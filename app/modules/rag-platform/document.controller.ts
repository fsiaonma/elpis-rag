import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { BaseController, ConfigService } from '@fsiaonma/elpis/nest';
import { createHash, randomBytes } from 'crypto';
import fs from 'fs/promises';
import { jobStart } from '@fsiaonma/elpis';
import { RagStore } from '../../store/rag.store';
import { hashContent } from '../../rag/chunk-document';
import { resolveKbVectorIndex } from '../../rag/vector-store.factory';
import { fileExtension, parseDocumentFile } from '../../rag/parse-document';

@Controller('api/proj/document')
export class DocumentController extends BaseController {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @Get('list')
  async list(@Param() _params: unknown, @Body() _body: unknown) {
    return this.fail('Use /api/proj/document/kb/:knowledgeBaseId/list', 50000);
  }

  @Get('kb/:knowledgeBaseId/list')
  async listByKb(@Param('knowledgeBaseId') knowledgeBaseId: string) {
    const docs = await this.store.listDocuments(knowledgeBaseId);
    return this.success(docs, { total: docs.length });
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return this.fail('Document not found', 40404);
    }
    const parsed = await this.store.loadParsedText(id);
    const chunks = await this.store.loadChunks(id);
    return this.success({ ...doc, parsedText: parsed, chunks });
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return this.fail('Document not found', 40404);
    }
    const kb = await this.store.getKnowledgeBase(doc.knowledgeBaseId);
    await this.store.deleteDocument(id);
    if (kb) {
      const vector = resolveKbVectorIndex(this.configService, this.store.dataDir, kb);
      await vector.deleteByDocument(id);
    }
    return this.success({ id });
  }

  @Post('kb/:knowledgeBaseId/upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @Param('knowledgeBaseId') knowledgeBaseId: string,
    @UploadedFile() file?: { buffer: Buffer; originalname: string; mimetype: string; size: number },
    @Body() body?: { overwrite?: string },
  ) {
    const kb = await this.store.getKnowledgeBase(knowledgeBaseId);
    if (!kb) {
      return this.fail('Knowledge base not found', 40404);
    }
    if (!file) {
      return this.fail('file is required', 50000);
    }

    const uploadCfg = this.configService.get('rag.upload') as {
      maxFileBytes: number;
      allowedExtensions: string[];
    };
    if (file.size > uploadCfg.maxFileBytes) {
      return this.fail('File too large', 50000);
    }
    file.originalname = decodeUploadName(file.originalname);
    const ext = fileExtension(file.originalname);
    if (!uploadCfg.allowedExtensions.includes(ext)) {
      return this.fail(`Unsupported file type: ${ext}`, 50000);
    }

    const fileHash = createHash('sha256').update(file.buffer).digest('hex');
    const existing = (await this.store.listDocuments(knowledgeBaseId)).find((d) => d.fileHash === fileHash);
    if (existing && body?.overwrite !== 'true') {
      return this.fail('Duplicate document (same file hash). Set overwrite=true to replace.', 50001);
    }

    const documentId = existing?.id ?? `doc-${randomBytes(4).toString('hex')}`;
    const indexVersion = existing ? existing.indexVersion + 1 : 1;

    await fs.mkdir(this.store.uploadDir(documentId), { recursive: true });
    const target = this.store.uploadPath(documentId, file.originalname);
    await fs.writeFile(target, file.buffer);

    let contentHash = '';
    try {
      const parsed = await parseDocumentFile(target, ext);
      contentHash = hashContent(parsed.text);
    } catch {
      contentHash = fileHash;
    }

    let record = await this.store.getDocument(documentId);
    if (record) {
      record.name = file.originalname;
      record.mimeType = file.mimetype;
      record.extension = ext;
      record.size = file.size;
      record.fileHash = fileHash;
      record.contentHash = contentHash;
      record.status = 'pending';
      record.chunkCount = 0;
      record.indexVersion = indexVersion;
      await this.store.saveDocument(record);
    } else {
      record = await this.store.createDocument({
        id: documentId,
        knowledgeBaseId,
        name: file.originalname,
        mimeType: file.mimetype,
        extension: ext,
        size: file.size,
        fileHash,
        contentHash,
        status: 'pending',
        chunkCount: 0,
        indexVersion,
      });
    }

    kb.status = 'indexing';
    await this.store.saveKnowledgeBase(kb);

    void jobStart('document-ingest', { input: { documentId } }).catch((error: unknown) => {
      console.error('[document-ingest]', error);
    });

    return this.success(record);
  }

  @Post(':id/reindex')
  async reindex(@Param('id') id: string) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return this.fail('Document not found', 40404);
    }
    doc.indexVersion += 1;
    doc.status = 'pending';
    await this.store.saveDocument(doc);
    await jobStart('document-ingest', { input: { documentId: id } });
    return this.success(doc);
  }
}

/**
 * multer 按 latin1 解码 multipart 里的文件名，中文文件名会变成乱码。
 * 如果文件名的每个字符都落在单字节范围内，并且按 UTF-8 重新解码后是合法文本，就还原它；
 * 本来就是纯 ASCII 或已经是正确 Unicode 的文件名保持不变。
 */
function decodeUploadName(name: string): string {
  if (!/[\u0080-\u00ff]/.test(name) || /[^\u0000-\u00ff]/.test(name)) {
    return name;
  }
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\ufffd') ? name : decoded;
}
