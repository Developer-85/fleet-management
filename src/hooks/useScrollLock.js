import { useEffect } from 'react'

let lockCount = 0
let savedStyles = null
let savedScrollY = 0

function lockScroll() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  if (lockCount === 0) {
    const html = document.documentElement
    const body = document.body

    savedScrollY = window.scrollY || window.pageYOffset || 0
    const scrollbarWidth = window.innerWidth - html.clientWidth
    const shouldFixBody = savedScrollY > 0 || window.innerWidth < 1280

    savedStyles = {
      htmlOverflow: html.style.overflow,
      htmlOverscrollBehavior: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscrollBehavior: body.style.overscrollBehavior,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      bodyPaddingRight: body.style.paddingRight,
      appliedFixed: shouldFixBody,
    }

    if (scrollbarWidth > 0) {
      const currentPaddingRight = parseFloat(window.getComputedStyle(body).paddingRight) || 0
      body.style.paddingRight = `${currentPaddingRight + scrollbarWidth}px`
    }

    html.style.overflow = 'hidden'
    html.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    body.style.overscrollBehavior = 'none'

    // Lock body position on scrolled/mobile viewports so touch overscroll or backdrop gestures cannot scroll the page
    if (shouldFixBody) {
      body.style.position = 'fixed'
      body.style.top = `-${savedScrollY}px`
      body.style.left = '0'
      body.style.right = '0'
      body.style.width = '100%'
    }
  }

  lockCount += 1
}

function unlockScroll() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return

  lockCount = Math.max(0, lockCount - 1)
  if (lockCount > 0 || !savedStyles) return

  const html = document.documentElement
  const body = document.body
  const restoreY = savedScrollY
  const { appliedFixed } = savedStyles

  html.style.overflow = savedStyles.htmlOverflow
  html.style.overscrollBehavior = savedStyles.htmlOverscrollBehavior
  body.style.overflow = savedStyles.bodyOverflow
  body.style.overscrollBehavior = savedStyles.bodyOverscrollBehavior
  body.style.position = savedStyles.bodyPosition
  body.style.top = savedStyles.bodyTop
  body.style.left = savedStyles.bodyLeft
  body.style.right = savedStyles.bodyRight
  body.style.width = savedStyles.bodyWidth
  body.style.paddingRight = savedStyles.bodyPaddingRight

  savedStyles = null

  if (appliedFixed && restoreY > 0) {
    window.scrollTo(0, restoreY)
  }
}

/**
 * Reference-counted background scroll lock for modals, drawers, and fullscreen overlays.
 */
export function useScrollLock(isLocked) {
  useEffect(() => {
    if (!isLocked) return undefined
    lockScroll()
    return () => {
      unlockScroll()
    }
  }, [isLocked])
}
