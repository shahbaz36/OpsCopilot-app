import { useRef, useState } from 'react'
import { AlertCircle, FileText, Upload, X } from 'lucide-react'
import { getApiErrorMessage } from '../../../api/index.js'
import { useApp } from '../../../context/appContext.js'
import { Button } from '../../ui/Button.jsx'
import { Modal } from '../../ui/Modal.jsx'

const MAX_PDF_BYTES = 10 * 1024 * 1024

function formatFileSize(bytes) {
  const size = Number(bytes)
  if (!Number.isFinite(size) || size < 0) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function validatePdfFile(file) {
  if (!file) return 'Please select a PDF file to upload.'
  const fileName = String(file.name || '').trim()
  const isPdfExt = fileName.toLowerCase().endsWith('.pdf')
  const isPdfMime = file.type === 'application/pdf' || file.type === ''
  if (!isPdfExt || !isPdfMime) {
    return 'Only PDF documents (.pdf) are supported.'
  }
  if (file.size <= 0) {
    return 'Selected PDF file is empty.'
  }
  if (file.size > MAX_PDF_BYTES) {
    return 'File size exceeds the 10 MB maximum upload limit.'
  }
  return null
}

/**
 * Modal dialog for validating, dragging/selecting, and uploading a policy PDF into the knowledge base.
 */
export function UploadPolicyModal({ open, onClose }) {
  const { uploadDocument } = useApp()

  const [selectedFile, setSelectedFile] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState(null)
  const fileInputRef = useRef(null)

  const resetUploadState = () => {
    setSelectedFile(null)
    setUploadError(null)
    setIsDragging(false)
    setUploading(false)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleClose = () => {
    if (uploading) return
    resetUploadState()
    onClose?.()
  }

  const handlePickFile = (file) => {
    if (!file) return
    const validationError = validatePdfFile(file)
    if (validationError) {
      setSelectedFile(null)
      setUploadError({ code: 'VALIDATION_ERROR', message: validationError })
      return
    }
    setSelectedFile(file)
    setUploadError(null)
  }

  const handleFileInputChange = (event) => {
    const file = event.target.files?.[0] || null
    handlePickFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    const file = event.dataTransfer?.files?.[0] || null
    handlePickFile(file)
  }

  const handleUploadSubmit = async (event) => {
    event.preventDefault()
    const validationError = validatePdfFile(selectedFile)
    if (validationError) {
      setUploadError({ code: 'VALIDATION_ERROR', message: validationError })
      return
    }

    setUploading(true)
    setUploadError(null)
    try {
      const result = await uploadDocument(selectedFile)
      if (result && (result.ok === false || result.success === false || result.error)) {
        const errPayload = result.error || result
        const code =
          errPayload?.code ||
          (result.statusCode === 409 ? '409 DUPLICATE_DOCUMENT' : 'UPLOAD_ERROR')
        setUploadError({ code, message: getApiErrorMessage(errPayload) })
        return
      }
      resetUploadState()
      onClose?.()
    } catch (err) {
      const statusCode = err?.statusCode ?? err?.response?.status
      const errorCode = err?.data?.error?.code ?? err?.error?.code
      if (statusCode === 409 || errorCode === 'DUPLICATE_DOCUMENT') {
        setUploadError({
          code: '409 DUPLICATE_DOCUMENT',
          message: getApiErrorMessage(err),
        })
      } else {
        setUploadError({
          code: statusCode ? `HTTP ${statusCode}` : 'UPLOAD_ERROR',
          message: getApiErrorMessage(err),
        })
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Upload Policy PDF"
      description="PDF documents are validated, deduplicated by content hash, and chunked for vector retrieval."
      size="md"
      footer={
        <>
          <Button
            variant="secondary"
            size="md"
            onClick={handleClose}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="upload-policy-pdf-form"
            variant="primary"
            size="md"
            loading={uploading}
            disabled={!selectedFile}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Upload &amp; Index PDF</span>
          </Button>
        </>
      }
    >
      <form id="upload-policy-pdf-form" onSubmit={handleUploadSubmit} className="space-y-4">
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileInputChange}
          className="sr-only"
          id="policy-pdf-file-input"
        />

        <div
          role="button"
          tabIndex={0}
          aria-label="Drop a policy PDF or press Enter to choose a file"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              fileInputRef.current?.click()
            }
          }}
          onDragEnter={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragOver={(event) => {
            event.preventDefault()
            setIsDragging(true)
          }}
          onDragLeave={(event) => {
            event.preventDefault()
            setIsDragging(false)
          }}
          onDrop={handleDrop}
          className={`rounded-lg border border-dashed p-6 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
            isDragging
              ? 'border-accent bg-accent-subtle'
              : 'border-control bg-inset hover:bg-hover'
          }`}
        >
          <div className="mx-auto h-9 w-9 rounded-md bg-surface border border-subtle flex items-center justify-center text-muted mb-2.5">
            <Upload className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="text-[13px] font-medium text-primary">
            Drop a policy PDF here, or click to browse
          </div>
          <div className="mt-1 text-[12px] text-muted">
            Accepted format: <code className="font-mono">.pdf</code> · Max size: 10 MB
          </div>
        </div>

        {selectedFile && (
          <div className="px-3 py-2.5 rounded-md bg-inset border border-subtle flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="h-4 w-4 text-accent-text shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-[12px] font-medium text-primary truncate">
                  {selectedFile.name}
                </div>
                <div className="text-[11px] tabular-nums text-muted">
                  {formatFileSize(selectedFile.size)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={uploading}
              onClick={() => {
                setSelectedFile(null)
                setUploadError(null)
                if (fileInputRef.current) fileInputRef.current.value = ''
              }}
              aria-label="Remove selected file"
              className="h-6 w-6 rounded flex items-center justify-center text-muted hover:text-primary hover:bg-hover cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {uploadError && (
          <div
            role="alert"
            className="px-3 py-2.5 rounded-md bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-start gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              {uploadError.code && (
                <div className="font-mono text-[11px] font-semibold">
                  {uploadError.code}
                </div>
              )}
              <div>{uploadError.message}</div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  )
}
