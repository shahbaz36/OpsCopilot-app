import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  authApi,
  documentApi,
  getAccessToken,
  getApiErrorMessage,
  ticketApi,
  workspaceApi,
} from '../api/index.js'
import { AppContext } from './appContext.js'

const EMPTY_LIST = []
const WORKSPACE_STORAGE_KEY = 'opscopilot-active-workspace'

function readStoredWorkspaceId() {
  try {
    return localStorage.getItem(WORKSPACE_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeStoredWorkspaceId(workspaceId) {
  try {
    if (workspaceId) {
      localStorage.setItem(WORKSPACE_STORAGE_KEY, workspaceId)
    } else {
      localStorage.removeItem(WORKSPACE_STORAGE_KEY)
    }
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function getHttpStatus(err) {
  return err?.statusCode ?? err?.status ?? err?.response?.status ?? null
}

/**
 * Global application provider handling real Express session hydration, active workspace,
 * router-driven redirects, session triage/execution metadata, command palette, and API actions.
 */
export function AppProvider({ children }) {
  const navigate = useNavigate()
  // Keep a ref to navigate because declarative useNavigate() changes identity per pathname.
  const navigateRef = useRef(navigate)
  useEffect(() => {
    navigateRef.current = navigate
  }, [navigate])

  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [workspaces, setWorkspaces] = useState([])
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState(readStoredWorkspaceId)
  const [tickets, setTickets] = useState([])
  const [documents, setDocuments] = useState([])
  const [members, setMembers] = useState([])
  const [triageResultsByTicketId, setTriageResultsByTicketId] = useState({})
  const [fetchedKey, setFetchedKey] = useState(null)
  const [manualLoading, setManualLoading] = useState(false)
  const [apiError, setApiError] = useState(null)

  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    const handleGlobalKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [])

  const activeWorkspace = useMemo(
    () => workspaces.find((ws) => ws._id === activeWorkspaceId) || null,
    [workspaces, activeWorkspaceId],
  )

  const membershipRole = activeWorkspace?.role || 'viewer'

  const setActiveWorkspaceId = useCallback((workspaceId) => {
    setActiveWorkspaceIdState(workspaceId)
    writeStoredWorkspaceId(workspaceId)
  }, [])

  const resetSessionState = useCallback(
    (errorMessage = null, redirectToSignin = true) => {
      setUser(null)
      setWorkspaces([])
      setActiveWorkspaceId(null)
      setTickets([])
      setDocuments([])
      setMembers([])
      setTriageResultsByTicketId({})
      setFetchedKey(null)
      setCommandOpen(false)
      setApiError(errorMessage)
      if (redirectToSignin) {
        navigateRef.current('/signin', { replace: true })
      }
    },
    [setActiveWorkspaceId],
  )

  const handleActionError = useCallback(
    (err) => {
      const msg = getApiErrorMessage(err)
      if (getHttpStatus(err) === 401 && !getAccessToken()) {
        resetSessionState(msg, true)
        return msg
      }
      setApiError(msg)
      return msg
    },
    [resetSessionState],
  )

  const fetchWorkspaceResources = useCallback(async (workspaceId, role) => {
    const requests = [ticketApi.list(workspaceId), documentApi.list(workspaceId)]
    const canReadMembers = role === 'owner' || role === 'admin'
    if (canReadMembers) {
      requests.push(workspaceApi.listMembers(workspaceId))
    }
    const results = await Promise.all(requests)
    return {
      tickets: results[0]?.data?.tickets || [],
      documents: results[1]?.data?.docs || [],
      members: canReadMembers ? results[2]?.data?.members || [] : [],
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    async function bootstrapSession() {
      try {
        await authApi.refresh()
        const meRes = await authApi.me()

        if (cancelled) return
        const hydratedUser = meRes?.data?.user || null
        setUser(hydratedUser)

        if (!hydratedUser) {
          setWorkspaces([])
          setActiveWorkspaceId(null)
          setAuthReady(true)
          return
        }

        const wsRes = await workspaceApi.list()
        if (cancelled) return
        const wsList = wsRes?.data?.workspaces || []
        setWorkspaces(wsList)

        const storedId = readStoredWorkspaceId()
        const matched = wsList.find((ws) => ws._id === storedId) || wsList[0] || null
        setActiveWorkspaceId(matched?._id || null)
        setApiError(null)
        setAuthReady(true)
      } catch (err) {
        if (cancelled) return
        const status = getHttpStatus(err)
        const errorMessage = status !== 401 && status !== 403 ? getApiErrorMessage(err) : null
        resetSessionState(errorMessage, false)
        setAuthReady(true)
      }
    }

    bootstrapSession()
    return () => {
      cancelled = true
    }
  }, [setActiveWorkspaceId, resetSessionState])

  const activeWorkspaceKey =
    authReady && user && activeWorkspace
      ? `${activeWorkspace._id}:${activeWorkspace.role}`
      : null

  useEffect(() => {
    if (!activeWorkspaceKey || !activeWorkspace) return undefined
    let cancelled = false

    fetchWorkspaceResources(activeWorkspace._id, activeWorkspace.role)
      .then((res) => {
        if (cancelled) return
        setTickets(res.tickets)
        setDocuments(res.documents)
        setMembers(res.members)
        setApiError(null)
        setFetchedKey(activeWorkspaceKey)
      })
      .catch((err) => {
        if (cancelled) return
        handleActionError(err)
        setFetchedKey(activeWorkspaceKey)
      })

    return () => {
      cancelled = true
    }
  }, [activeWorkspaceKey, activeWorkspace, fetchWorkspaceResources, handleActionError])

  const dataLoading =
    !authReady || manualLoading || Boolean(activeWorkspaceKey && fetchedKey !== activeWorkspaceKey)
  const scopedTickets = activeWorkspaceKey ? tickets : EMPTY_LIST
  const scopedDocuments = activeWorkspaceKey ? documents : EMPTY_LIST
  const scopedMembers = activeWorkspaceKey ? members : EMPTY_LIST

  const refreshWorkspaceData = useCallback(async () => {
    if (!activeWorkspace) return
    setManualLoading(true)
    setApiError(null)
    try {
      const res = await fetchWorkspaceResources(activeWorkspace._id, activeWorkspace.role)
      setTickets(res.tickets)
      setDocuments(res.documents)
      setMembers(res.members)
      setFetchedKey(`${activeWorkspace._id}:${activeWorkspace.role}`)
    } catch (err) {
      handleActionError(err)
    } finally {
      setManualLoading(false)
    }
  }, [activeWorkspace, fetchWorkspaceResources, handleActionError])

  const fetchTicketById = useCallback(
    async (ticketId) => {
      if (!activeWorkspace || !ticketId) return null
      try {
        const res = await ticketApi.getById(activeWorkspace._id, ticketId)
        const fetchedTicket = res?.data?.ticket || null
        if (fetchedTicket) {
          setTickets((prev) => {
            const exists = prev.some((t) => t._id === fetchedTicket._id)
            return exists
              ? prev.map((t) => (t._id === fetchedTicket._id ? fetchedTicket : t))
              : [fetchedTicket, ...prev]
          })
        }
        return fetchedTicket
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [activeWorkspace, handleActionError],
  )

  const signin = useCallback(
    async ({ email, password }) => {
      setApiError(null)
      try {
        await authApi.signin({ email, password })
        const [meRes, wsRes] = await Promise.all([authApi.me(), workspaceApi.list()])
        const nextUser = meRes?.data?.user || null
        const wsList = wsRes?.data?.workspaces || []
        const firstWorkspace = wsList[0] || null

        setUser(nextUser)
        setWorkspaces(wsList)
        setActiveWorkspaceId(firstWorkspace?._id || null)
        setFetchedKey(null)
        navigateRef.current(wsList.length > 0 ? '/overview' : '/onboarding', { replace: true })
        return { user: nextUser, workspaces: wsList }
      } catch (err) {
        const msg = getApiErrorMessage(err)
        setApiError(msg)
        throw err
      }
    },
    [setActiveWorkspaceId],
  )

  const signup = useCallback(
    async ({ email, password, confirmPassword, fullName }) => {
      setApiError(null)
      try {
        const res = await authApi.signup({ email, password, confirmPassword, fullName })
        const [meRes, wsRes] = await Promise.all([authApi.me(), workspaceApi.list()])
        const nextUser = meRes?.data?.user || res?.data?.newUser || null
        const wsList = wsRes?.data?.workspaces || []

        setUser(nextUser)
        setWorkspaces(wsList)
        setActiveWorkspaceId(wsList[0]?._id || null)
        setFetchedKey(null)
        navigateRef.current(wsList.length > 0 ? '/overview' : '/onboarding', { replace: true })
        return res
      } catch (err) {
        const msg = getApiErrorMessage(err)
        setApiError(msg)
        throw err
      }
    },
    [setActiveWorkspaceId],
  )

  const signout = useCallback(async () => {
    setApiError(null)
    try {
      await authApi.signout()
    } finally {
      resetSessionState(null, true)
    }
  }, [resetSessionState])

  const createWorkspace = useCallback(
    async ({ name, slug }) => {
      setApiError(null)
      try {
        const res = await workspaceApi.create({ name, slug })
        const createdWs = res?.data?.workspace
        const wsRes = await workspaceApi.list()
        const wsList = wsRes?.data?.workspaces || []

        setWorkspaces(wsList)
        setFetchedKey(null)
        if (createdWs?._id) {
          setActiveWorkspaceId(createdWs._id)
        } else if (wsList[0]?._id) {
          setActiveWorkspaceId(wsList[0]._id)
        }
        navigateRef.current('/overview')
        return res?.data || res
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [setActiveWorkspaceId, handleActionError],
  )

  const addMember = useCallback(
    async ({ email, role }) => {
      if (!activeWorkspace) throw new Error('No active workspace selected')
      setApiError(null)
      try {
        const res = await workspaceApi.addMember(activeWorkspace._id, { email, role })
        const membersRes = await workspaceApi.listMembers(activeWorkspace._id)
        setMembers(membersRes?.data?.members || [])
        return res
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [activeWorkspace, handleActionError],
  )

  const uploadDocument = useCallback(
    async (file) => {
      if (!activeWorkspace) throw new Error('No active workspace selected')
      setApiError(null)
      try {
        const res = await documentApi.upload(activeWorkspace._id, file)
        await refreshWorkspaceData()
        return res
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [activeWorkspace, refreshWorkspaceData, handleActionError],
  )

  const createTicket = useCallback(
    async ({ rawEmail, customerName, customerEmail }) => {
      if (!activeWorkspace) throw new Error('No active workspace selected')
      setApiError(null)
      try {
        const res = await ticketApi.create(activeWorkspace._id, {
          rawEmail,
          customerName,
          customerEmail,
        })
        const createdTicket = res?.data?.ticket || null
        const triage = res?.data?.triage || null
        if (createdTicket?._id) {
          setTriageResultsByTicketId((prev) => ({
            ...prev,
            [createdTicket._id]: {
              ...(prev[createdTicket._id] || {}),
              triage,
            },
          }))
        }
        const ticketsRes = await ticketApi.list(activeWorkspace._id)
        setTickets(ticketsRes?.data?.tickets || [])
        return {
          success: res?.success ?? true,
          ...(res?.data || {}),
          data: res?.data,
        }
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [activeWorkspace, handleActionError],
  )

  const resolveTicket = useCallback(
    async (ticketId, { action, editedResponse }) => {
      if (!activeWorkspace) throw new Error('No active workspace selected')
      setApiError(null)
      try {
        const res = await ticketApi.resolve(activeWorkspace._id, ticketId, {
          action,
          editedResponse,
        })
        const updatedTicket = res?.data?.ticket || null
        const execution = res?.data?.execution || null
        if (updatedTicket?._id) {
          setTickets((prev) =>
            prev.map((item) => (item._id === updatedTicket._id ? updatedTicket : item)),
          )
          setTriageResultsByTicketId((prev) => ({
            ...prev,
            [updatedTicket._id]: {
              ...(prev[updatedTicket._id] || {}),
              execution,
            },
          }))
        }
        return {
          success: res?.success ?? true,
          ...(res?.data || {}),
          data: res?.data,
        }
      } catch (err) {
        handleActionError(err)
        throw err
      }
    },
    [activeWorkspace, handleActionError],
  )

  const value = useMemo(
    () => ({
      user,
      authReady,
      workspaces,
      activeWorkspaceId,
      setActiveWorkspaceId,
      activeWorkspace,
      membershipRole,
      tickets: scopedTickets,
      documents: scopedDocuments,
      members: scopedMembers,
      triageResultsByTicketId,
      dataLoading,
      apiError,
      setApiError,
      commandOpen,
      setCommandOpen,
      refreshWorkspaceData,
      fetchTicketById,
      signin,
      signup,
      signout,
      createWorkspace,
      addMember,
      uploadDocument,
      createTicket,
      resolveTicket,
    }),
    [
      user,
      authReady,
      workspaces,
      activeWorkspaceId,
      setActiveWorkspaceId,
      activeWorkspace,
      membershipRole,
      scopedTickets,
      scopedDocuments,
      scopedMembers,
      triageResultsByTicketId,
      dataLoading,
      apiError,
      commandOpen,
      refreshWorkspaceData,
      fetchTicketById,
      signin,
      signup,
      signout,
      createWorkspace,
      addMember,
      uploadDocument,
      createTicket,
      resolveTicket,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
