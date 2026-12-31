import { useState, useEffect, useCallback } from 'react'

// Capture beforeinstallprompt globally at module load so it is never missed
// before the user navigates to Settings.
let deferredInstallPrompt = null
const listeners = new Set()

const notifyListeners = () => {
  for (const listener of listeners) {
    listener()
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredInstallPrompt = event
    notifyListeners()
  })

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null
    notifyListeners()
  })
}

function getStandaloneState() {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator?.standalone === true
  )
}

function detectPlatforms() {
  if (typeof navigator === 'undefined') {
    return { isIos: false, isMacSafari: false }
  }
  const ua = navigator.userAgent || ''
  const isIpadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  const isIos = /iPad|iPhone|iPod/.test(ua) || isIpadOs
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|FxiOS|OPR/.test(ua)
  const isMacSafari = !isIos && /Macintosh/.test(ua) && isSafari
  return { isIos, isMacSafari }
}

/**
 * Provides cross-platform PWA install state and trigger for Android, iOS, and Desktop.
 */
export function usePwaInstall() {
  const [hasPrompt, setHasPrompt] = useState(() => Boolean(deferredInstallPrompt))
  const [isInstalled, setIsInstalled] = useState(getStandaloneState)
  const [{ isIos, isMacSafari }] = useState(detectPlatforms)

  useEffect(() => {
    const sync = () => {
      setHasPrompt(Boolean(deferredInstallPrompt))
      setIsInstalled(getStandaloneState())
    }
    listeners.add(sync)
    sync()

    const mediaQuery = window.matchMedia?.('(display-mode: standalone)')
    mediaQuery?.addEventListener?.('change', sync)
    return () => {
      listeners.delete(sync)
      mediaQuery?.removeEventListener?.('change', sync)
    }
  }, [])

  const promptInstall = useCallback(async () => {
    if (!deferredInstallPrompt) return { outcome: 'unavailable' }
    const promptEvent = deferredInstallPrompt
    deferredInstallPrompt = null
    notifyListeners()
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice?.outcome === 'accepted') {
      setIsInstalled(true)
    }
    return choice || { outcome: 'dismissed' }
  }, [])

  return {
    canInstallNative: hasPrompt && !isInstalled,
    isInstalled,
    isIos,
    isMacSafari,
    promptInstall,
  }
}
