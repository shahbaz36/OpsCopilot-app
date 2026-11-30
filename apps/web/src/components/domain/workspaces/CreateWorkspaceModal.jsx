import { useState } from 'react'
import { getApiErrorMessage } from '../../../api/index.js'
import { useApp } from '../../../context/appContext.js'
import { Button } from '../../ui/Button.jsx'
import { Input } from '../../ui/Input.jsx'
import { Modal } from '../../ui/Modal.jsx'
import { finalizeSlug, sanitizeSlugInput } from './workspaceSlug.js'

/**
 * Modal dialog for provisioning a new multi-tenant workspace.
 */
export function CreateWorkspaceModal({ open, onClose }) {
  const { createWorkspace } = useApp()

  const [wsName, setWsName] = useState('')
  const [wsSlug, setWsSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)
  const [wsSubmitting, setWsSubmitting] = useState(false)
  const [wsError, setWsError] = useState('')

  const resetForm = () => {
    setWsName('')
    setWsSlug('')
    setSlugEdited(false)
    setWsError('')
  }

  const handleClose = () => {
    if (wsSubmitting) return
    resetForm()
    onClose?.()
  }

  const handleCreateWorkspace = async (event) => {
    event.preventDefault()
    const trimmedName = wsName.trim()
    const cleanSlug = finalizeSlug(wsSlug || trimmedName)
    if (!trimmedName || !cleanSlug) {
      setWsError('Workspace name and valid slug are required.')
      return
    }

    setWsSubmitting(true)
    setWsError('')
    try {
      await createWorkspace({ name: trimmedName, slug: cleanSlug })
      resetForm()
      onClose?.()
    } catch (err) {
      setWsError(getApiErrorMessage(err))
    } finally {
      setWsSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create Workspace"
      description="Provision an isolated multi-tenant workspace for tickets and policy documents."
      size="sm"
      footer={
        <>
          <Button
            variant="secondary"
            size="sm"
            onClick={handleClose}
            disabled={wsSubmitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="create-workspace-modal-form"
            size="sm"
            loading={wsSubmitting}
          >
            Create Workspace
          </Button>
        </>
      }
    >
      <form
        id="create-workspace-modal-form"
        onSubmit={handleCreateWorkspace}
        className="space-y-3"
      >
        {wsError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-md bg-status-failed-bg border border-status-failed-border text-[12px] text-status-failed-text"
          >
            {wsError}
          </div>
        )}
        <div className="space-y-1">
          <label
            htmlFor="create-workspace-name"
            className="block text-[12px] font-medium text-secondary"
          >
            Workspace Name
          </label>
          <Input
            id="create-workspace-name"
            value={wsName}
            onChange={(event) => {
              const next = event.target.value
              setWsName(next)
              if (!slugEdited) {
                setWsSlug(finalizeSlug(next))
              }
            }}
            placeholder="Acme Production Ops"
            disabled={wsSubmitting}
            required
          />
        </div>
        <div className="space-y-1">
          <label
            htmlFor="create-workspace-slug"
            className="block text-[12px] font-medium text-secondary"
          >
            Workspace Slug
          </label>
          <Input
            id="create-workspace-slug"
            value={wsSlug}
            onChange={(event) => {
              setSlugEdited(true)
              setWsSlug(sanitizeSlugInput(event.target.value))
            }}
            placeholder="acme-production-ops"
            className="font-mono"
            disabled={wsSubmitting}
            required
          />
        </div>
      </form>
    </Modal>
  )
}
