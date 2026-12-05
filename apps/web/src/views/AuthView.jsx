import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, Building2, Eye, EyeOff, Moon, Sun } from 'lucide-react'
import { getApiErrorMessage } from '../api/index.js'
import { BrandMark } from '../components/domain/auth/BrandMark.jsx'
import { finalizeSlug, sanitizeSlugInput } from '../components/domain/workspaces/workspaceSlug.js'
import { Button } from '../components/ui/Button.jsx'
import { Input } from '../components/ui/Input.jsx'
import { useApp } from '../context/appContext.js'
import { useTheme } from '../theme/themeContext.js'

function extractActionError(result) {
  if (!result || typeof result !== 'object') return null
  if (result.ok === false || result.success === false || result.error) {
    return getApiErrorMessage(result.error || result)
  }
  return null
}

/**
 * Handles authentication (/signin, /signup) and workspace provisioning (/onboarding).
 */
export function AuthView({ mode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const {
    user,
    workspaces = [],
    apiError,
    setApiError,
    signin,
    signup,
    createWorkspace,
  } = useApp()
  const { theme, toggleTheme } = useTheme()

  const currentPath =
    mode === 'signup'
      ? '/signup'
      : mode === 'onboarding'
        ? '/onboarding'
        : mode === 'signin'
          ? '/signin'
          : location.pathname || '/signin'
  const isOnboardingMode = Boolean(
    user && (currentPath === '/onboarding' || workspaces.length === 0),
  )

  const [tabState, setTabState] = useState({
    routePath: currentPath,
    tab: currentPath === '/signup' ? 'signup' : 'signin',
  })
  const activeTab =
    tabState.routePath === currentPath
      ? tabState.tab
      : currentPath === '/signup'
        ? 'signup'
        : 'signin'

  const [signinEmail, setSigninEmail] = useState('')
  const [signinPassword, setSigninPassword] = useState('')
  const [showSigninPassword, setShowSigninPassword] = useState(false)

  const [fullName, setFullName] = useState('')
  const [signupEmail, setSignupEmail] = useState('')
  const [signupPassword, setSignupPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showSignupPassword, setShowSignupPassword] = useState(false)

  const [workspaceName, setWorkspaceName] = useState('')
  const [workspaceSlug, setWorkspaceSlug] = useState('')
  const [slugEdited, setSlugEdited] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [errorState, setErrorState] = useState({ scope: '', message: '' })

  const errorScope = isOnboardingMode ? 'onboarding' : `${currentPath}:${activeTab}`
  const formError = errorState.scope === errorScope ? errorState.message : ''
  const contextError = apiError ? getApiErrorMessage(apiError) : ''
  const displayError = formError || contextError
  const setFormError = (message) => {
    setErrorState({ scope: errorScope, message: message || '' })
  }

  useEffect(() => {
    if (
      user &&
      workspaces.length > 0 &&
      (currentPath === '/signin' || currentPath === '/signup')
    ) {
      navigate('/overview', { replace: true })
    }
  }, [user, workspaces.length, currentPath, navigate])

  const handleTabSwitch = (nextTab) => {
    const targetPath = nextTab === 'signup' ? '/signup' : '/signin'
    setTabState({ routePath: targetPath, tab: nextTab })
    setErrorState({ scope: '', message: '' })
    setApiError?.(null)
    navigate(targetPath)
  }

  const handleSignInSubmit = async (event) => {
    event.preventDefault()
    const trimmedEmail = signinEmail.trim()
    if (!trimmedEmail || !signinPassword) {
      setFormError('Both email and password are required to sign in.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid work email address.')
      return
    }

    setSubmitting(true)
    setFormError('')
    setApiError?.(null)
    try {
      const result = await signin({ email: trimmedEmail, password: signinPassword })
      const errMsg = extractActionError(result)
      if (errMsg) {
        setFormError(errMsg)
      }
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSignUpSubmit = async (event) => {
    event.preventDefault()
    const trimmedName = fullName.trim()
    const trimmedEmail = signupEmail.trim()

    if (trimmedName.length < 3) {
      setFormError('Full name must be at least 3 characters.')
      return
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setFormError('Please enter a valid work email address.')
      return
    }
    if (signupPassword.length < 8) {
      setFormError('Password must be at least 8 characters.')
      return
    }
    if (signupPassword !== confirmPassword) {
      setFormError('Password and confirm password must match.')
      return
    }

    setSubmitting(true)
    setFormError('')
    setApiError?.(null)
    try {
      const result = await signup({
        fullName: trimmedName,
        email: trimmedEmail,
        password: signupPassword,
        confirmPassword,
      })
      const errMsg = extractActionError(result)
      if (errMsg) {
        setFormError(errMsg)
      }
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleWorkspaceNameChange = (event) => {
    const nextName = event.target.value
    setWorkspaceName(nextName)
    if (!slugEdited) {
      setWorkspaceSlug(sanitizeSlugInput(nextName).replace(/^-+/, ''))
    }
  }

  const handleWorkspaceSlugChange = (event) => {
    const raw = event.target.value
    setSlugEdited(raw.length > 0)
    setWorkspaceSlug(sanitizeSlugInput(raw))
  }

  const handleCreateWorkspaceSubmit = async (event) => {
    event.preventDefault()
    const trimmedName = workspaceName.trim()
    const cleanSlug = finalizeSlug(workspaceSlug || trimmedName)

    if (!trimmedName) {
      setFormError('Workspace name is required.')
      return
    }
    if (!cleanSlug) {
      setFormError('Workspace slug must contain lowercase letters or numbers ([a-z0-9-]).')
      return
    }

    setSubmitting(true)
    setFormError('')
    setApiError?.(null)
    try {
      const result = await createWorkspace({ name: trimmedName, slug: cleanSlug })
      const errMsg = extractActionError(result)
      if (errMsg) {
        setFormError(errMsg)
        return
      }
      navigate('/overview')
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-canvas [background-image:var(--auth-glow)] text-primary flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-4 right-4">
        <Button
          variant="secondary"
          size="sm"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Light</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Dark</span>
            </>
          )}
        </Button>
      </div>

      <div className="w-full max-w-[400px] bg-surface border border-subtle rounded-lg p-6">
        <div className="pb-5 border-b border-subtle">
          <BrandMark />
        </div>

        {isOnboardingMode ? (
          <div className="pt-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-[16px] leading-5 font-semibold tracking-[-0.015em] text-primary">
                  Create Workspace
                </h1>
                <p className="mt-1 text-[12px] leading-4 text-secondary">
                  Provision an isolated tenant for policy PDFs, CRAG indexing, and HITL triage.
                </p>
              </div>
              <div className="h-8 w-8 rounded-md bg-inset border border-subtle flex items-center justify-center text-muted shrink-0">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>

            {user?.email && (
              <div className="mt-3 px-2.5 py-1.5 rounded bg-inset border border-subtle text-[12px] text-secondary flex items-center justify-between gap-2">
                <span className="truncate">Signed in as {user.email}</span>
                {workspaces.length > 0 && (
                  <button
                    type="button"
                    onClick={() => navigate('/overview')}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-text hover:underline shrink-0 cursor-pointer"
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    Back
                  </button>
                )}
              </div>
            )}

            {displayError && (
              <div
                role="alert"
                className="mt-4 px-3 py-2.5 rounded-md bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{displayError}</span>
              </div>
            )}

            <form onSubmit={handleCreateWorkspaceSubmit} className="mt-4 space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="workspace-name"
                  className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                >
                  Workspace Name
                </label>
                <Input
                  id="workspace-name"
                  type="text"
                  placeholder="Acme Production Ops"
                  value={workspaceName}
                  onChange={handleWorkspaceNameChange}
                  disabled={submitting}
                  autoFocus
                />
              </div>

              <div>
                <label
                  htmlFor="workspace-slug"
                  className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                >
                  Workspace Slug
                </label>
                <Input
                  id="workspace-slug"
                  type="text"
                  placeholder="acme-prod-ops"
                  className="font-mono"
                  value={workspaceSlug}
                  onChange={handleWorkspaceSlugChange}
                  disabled={submitting}
                />
                <p className="mt-1 text-[11px] leading-4 text-muted">
                  Auto-sanitized to lowercase letters, numbers, and hyphens (<code className="font-mono">[a-z0-9-]</code>).
                </p>
              </div>

              <div className="pt-1">
                <Button type="submit" variant="primary" className="w-full" loading={submitting}>
                  Create Workspace
                </Button>
              </div>
            </form>
          </div>
        ) : user ? (
          <div className="pt-5 space-y-4">
            <div>
              <h1 className="text-[16px] leading-5 font-semibold tracking-[-0.015em] text-primary">
                Session Active
              </h1>
              <p className="mt-1 text-[12px] leading-4 text-secondary">
                Signed in as <span className="font-medium text-primary">{user.fullName || user.email}</span>.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              className="w-full"
              onClick={() => navigate('/overview')}
            >
              Continue to Operations Overview
            </Button>
          </div>
        ) : (
          <div className="pt-5">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 rounded-md bg-inset border border-subtle"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'signin'}
                onClick={() => handleTabSwitch('signin')}
                className={`h-7 rounded text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  activeTab === 'signin'
                    ? 'bg-surface text-primary border border-subtle'
                    : 'text-secondary hover:text-primary border border-transparent'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'signup'}
                onClick={() => handleTabSwitch('signup')}
                className={`h-7 rounded text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
                  activeTab === 'signup'
                    ? 'bg-surface text-primary border border-subtle'
                    : 'text-secondary hover:text-primary border border-transparent'
                }`}
              >
                Sign Up
              </button>
            </div>

            {displayError && (
              <div
                role="alert"
                className="mt-4 px-3 py-2.5 rounded-md bg-status-failed-bg border border-status-failed-border text-status-failed-text text-[12px] leading-4 flex items-start gap-2"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{displayError}</span>
              </div>
            )}

            {activeTab === 'signin' ? (
              <form onSubmit={handleSignInSubmit} className="mt-4 space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="signin-email"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Work Email
                  </label>
                  <Input
                    id="signin-email"
                    type="email"
                    autoComplete="email"
                    placeholder="operator@company.com"
                    value={signinEmail}
                    onChange={(event) => setSigninEmail(event.target.value)}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="signin-password"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="signin-password"
                      type={showSigninPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="pr-9"
                      value={signinPassword}
                      onChange={(event) => setSigninPassword(event.target.value)}
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSigninPassword((prev) => !prev)}
                      aria-label={showSigninPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded flex items-center justify-center text-muted hover:text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {showSigninPassword ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <Button type="submit" variant="primary" className="w-full" loading={submitting}>
                    Sign In
                  </Button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSignUpSubmit} className="mt-4 space-y-3" noValidate>
                <div>
                  <label
                    htmlFor="signup-name"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Full Name
                  </label>
                  <Input
                    id="signup-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Jane Doe"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-email"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Work Email
                  </label>
                  <Input
                    id="signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="operator@company.com"
                    value={signupEmail}
                    onChange={(event) => setSignupEmail(event.target.value)}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label
                    htmlFor="signup-password"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Input
                      id="signup-password"
                      type={showSignupPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      className="pr-9"
                      value={signupPassword}
                      onChange={(event) => setSignupPassword(event.target.value)}
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignupPassword((prev) => !prev)}
                      aria-label={showSignupPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6 rounded flex items-center justify-center text-muted hover:text-primary cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {showSignupPassword ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="signup-confirm-password"
                    className="block text-[12px] leading-4 font-medium text-primary mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <Input
                    id="signup-confirm-password"
                    type={showSignupPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter your password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    disabled={submitting}
                  />
                </div>

                <div className="pt-1">
                  <Button type="submit" variant="primary" className="w-full" loading={submitting}>
                    Create Account
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default AuthView
