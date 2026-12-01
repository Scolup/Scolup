import * as React from "react"
import { useMatch } from "react-router"
import { useOnboardingCompleted } from "@/features/onboarding/onboardingStatus"
import { getSetting, getSettingSync, setSetting } from "@/services/storage"
import { SETTINGS_SYNCED_EVENT } from "@/features/sync/keys"
import {
  FREE_ACCENT_COLORS,
  SHOP_ITEMS,
  type AccentShopItem,
} from "@/features/shop/shopRules"
import {
  DECO_THEMES,
  isDecoThemeId,
  JOSE_CHRISTMAS_HAT,
  NEW_YEAR_THEME,
  NEW_YEAR_THEME_ITEM,
} from "@/features/shop/decoThemes"
import { useAppearance } from "@/features/shop/useAppearance"
import { useShop } from "@/features/shop/useShop"
import { ThemeContext, type Theme } from "./themeContext"

type ResolvedTheme = "dark" | "light"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
  disableTransitionOnChange?: boolean
}

const COLOR_SCHEME_QUERY = "(prefers-color-scheme: dark)"
const THEME_VALUES: Theme[] = ["dark", "light", "system"]

const ACCENT_COLORS: Record<
  string,
  { primary: string; foreground: string; image?: string }
> = {
  ...Object.fromEntries(
    FREE_ACCENT_COLORS.map(({ value, color, foreground }) => [
      value,
      { primary: color, foreground },
    ])
  ),
  // Colors sold in the shop come from the shop catalog.
  ...Object.fromEntries(
    SHOP_ITEMS.filter(
      (item): item is AccentShopItem => item.kind === "accent"
    ).map((item) => [
      item.value,
      {
        primary: item.color,
        foreground: item.foreground,
        ...(item.image ? { image: item.image } : {}),
      },
    ])
  ),
}

function isTheme(value: string | null): value is Theme {
  if (value === null) {
    return false
  }

  return THEME_VALUES.includes(value as Theme)
}

function getSystemTheme(): ResolvedTheme {
  if (window.matchMedia(COLOR_SCHEME_QUERY).matches) {
    return "dark"
  }

  return "light"
}

// --background in src/index.css: white in light, oklch(0.148 0.004 228.8) in
// dark. Kept as hex for the meta tag (computed from the token).
const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: "#ffffff",
  dark: "#090b0c",
}

function syncThemeColor(resolved: ResolvedTheme) {
  // The static media-based metas in index.html only follow the OS. Once the
  // app runs, the effective theme (light/dark/system) wins instead.
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.remove())
  const meta = document.createElement("meta")
  meta.name = "theme-color"
  meta.content = THEME_COLORS[resolved]
  document.head.appendChild(meta)
}

function disableTransitionsTemporarily() {
  const style = document.createElement("style")
  style.appendChild(
    document.createTextNode(
      "*,*::before,*::after{-webkit-transition:none!important;transition:none!important}"
    )
  )
  document.head.appendChild(style)

  return () => {
    window.getComputedStyle(document.body)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        style.remove()
      })
    })
  }
}

function isEditableTarget(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      !!target.closest("input, textarea, select, [contenteditable='true']"))
  )
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "theme",
  disableTransitionOnChange = true,
  ...props
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(() => {
    const cached = getSettingSync(storageKey)
    return typeof cached === "string" && isTheme(cached) ? cached : defaultTheme
  })

  React.useEffect(() => {
    getSetting(storageKey).then((stored) => {
      if (typeof stored === "string" && isTheme(stored)) {
        setThemeState(stored)
      }
    })
  }, [storageKey])

  const setTheme = React.useCallback(
    (nextTheme: Theme) => {
      setSetting(storageKey, nextTheme)
      setThemeState(nextTheme)
    },
    [storageKey]
  )

  const onboardingCompleted = useOnboardingCompleted() === true
  const onboardingStep = useMatch("/onboarding/:step")?.params.step
  const showAppearance =
    onboardingCompleted ||
    onboardingStep === "sync" ||
    onboardingStep === "theme" ||
    onboardingStep === "welcome"
  const { appearance, color, updateAppearance } =
    useAppearance(onboardingCompleted)
  const {
    theme: selectedDecoTheme,
    accessory: selectedJoseAccessory,
    history: inventoryHistory,
  } = appearance
  const { state: shop } = useShop()
  // The synced selection can arrive before the shop has loaded its owned items.
  const decoTheme =
    showAppearance &&
    isDecoThemeId(selectedDecoTheme) &&
    (selectedDecoTheme !== NEW_YEAR_THEME ||
      shop.owned.includes(NEW_YEAR_THEME_ITEM))
      ? selectedDecoTheme
      : ""
  const joseAccessory =
    showAppearance &&
    selectedJoseAccessory === JOSE_CHRISTMAS_HAT &&
    shop.owned.includes(JOSE_CHRISTMAS_HAT)
      ? selectedJoseAccessory
      : ""
  const accentColor = showAppearance && !decoTheme ? color : ""

  const setAccentColor = React.useCallback(
    (value: string) => updateAppearance("color", value),
    [updateAppearance]
  )
  const setDecoTheme = React.useCallback(
    (value: string) => updateAppearance("theme", value),
    [updateAppearance]
  )
  const setJoseAccessory = React.useCallback(
    (value: string) => updateAppearance("accessory", value),
    [updateAppearance]
  )

  React.useEffect(() => {
    const reload = () => {
      void getSetting(storageKey).then((stored) => {
        if (typeof stored === "string" && isTheme(stored)) setThemeState(stored)
      })
    }
    window.addEventListener(SETTINGS_SYNCED_EVENT, reload)
    return () => window.removeEventListener(SETTINGS_SYNCED_EVENT, reload)
  }, [storageKey])

  React.useLayoutEffect(() => {
    const root = document.documentElement
    const resolvedTheme = theme === "system" ? getSystemTheme() : theme
    const restoreTransitions = disableTransitionOnChange
      ? disableTransitionsTemporarily()
      : null

    root.classList.remove("light", "dark")
    root.classList.add(resolvedTheme)
    syncThemeColor(resolvedTheme)

    if (restoreTransitions) {
      restoreTransitions()
    }

    if (theme !== "system") {
      return undefined
    }

    const mediaQuery = window.matchMedia(COLOR_SCHEME_QUERY)
    const handleChange = () => {
      const systemTheme = getSystemTheme()
      root.classList.remove("light", "dark")
      root.classList.add(systemTheme)
      syncThemeColor(systemTheme)
    }

    mediaQuery.addEventListener("change", handleChange)

    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [theme, disableTransitionOnChange])

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) {
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) {
        return
      }

      if (isEditableTarget(event.target)) {
        return
      }

      if (event.key.toLowerCase() !== "d") {
        return
      }

      setThemeState((currentTheme) => {
        const nextTheme =
          currentTheme === "dark"
            ? "light"
            : currentTheme === "light"
              ? "dark"
              : getSystemTheme() === "dark"
                ? "light"
                : "dark"

        setSetting(storageKey, nextTheme)
        return nextTheme
      })
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [storageKey])

  React.useLayoutEffect(() => {
    const root = document.documentElement

    function applyAccent() {
      // A deco theme owns the accent while it is active: its hue must not
      // fight the equipped accent color. Removing the theme hands `--primary`
      // back to the accent color.
      const theme = isDecoThemeId(decoTheme) ? DECO_THEMES[decoTheme] : null
      const accent = theme ? null : ACCENT_COLORS[accentColor]
      const primary = theme?.accent ?? accent?.primary
      const isDark = root.classList.contains("dark")

      // A theme repaints the real surfaces, not just a faint overlay behind
      // the cards: background, cards, sheets and soft fills all take its hue.
      if (theme) {
        const mix = (percent: number, base: string) =>
          `color-mix(in srgb, ${theme.accent} ${percent}%, var(${base}))`
        root.style.setProperty(
          "--background",
          mix(isDark ? 26 : 14, "--background-base")
        )
        root.style.setProperty("--card", mix(isDark ? 22 : 10, "--card-base"))
        root.style.setProperty(
          "--popover",
          mix(isDark ? 22 : 10, "--popover-base")
        )
        root.style.setProperty("--muted", mix(isDark ? 28 : 16, "--muted-base"))
        root.style.setProperty(
          "--secondary",
          mix(isDark ? 28 : 16, "--secondary-base")
        )
        // List rows and fields use `bg-input/50`. Left neutral, that fill
        // almost disappears on the theme's tinted light background, so it
        // takes the theme hue too. Dark keeps its translucent white.
        if (isDark) {
          root.style.removeProperty("--input")
        } else {
          root.style.setProperty("--input", mix(30, "--input-base"))
        }
      } else {
        root.style.removeProperty("--background")
        root.style.removeProperty("--card")
        root.style.removeProperty("--popover")
        root.style.removeProperty("--muted")
        root.style.removeProperty("--secondary")
        root.style.removeProperty("--input")
      }

      if (!primary) {
        root.style.removeProperty("--primary")
        root.style.removeProperty("--primary-foreground")
        root.style.removeProperty("--accent-bg-overlay")
        root.style.removeProperty("--primary-bg-image")
        return
      }

      const alpha = isDark ? 0.08 : 0.04

      root.style.setProperty("--primary", primary)
      root.style.setProperty(
        "--primary-foreground",
        theme ? "#ffffff" : (accent?.foreground ?? "#ffffff")
      )
      root.style.setProperty(
        "--accent-bg-overlay",
        `color-mix(in srgb, ${primary} ${alpha * 100}%, transparent)`
      )
      // A gradient accent paints over the solid primary surfaces only (see
      // index.css); the soft primary tints and texts keep the solid color.
      // Themes are always a flat signature hue.
      if (accent?.image) {
        root.style.setProperty("--primary-bg-image", accent.image)
      } else {
        root.style.removeProperty("--primary-bg-image")
      }
    }

    applyAccent()

    const observer = new MutationObserver(applyAccent)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })

    return () => observer.disconnect()
  }, [accentColor, decoTheme])

  const value = React.useMemo(
    () => ({
      theme,
      setTheme,
      accentColor,
      setAccentColor,
      decoTheme,
      setDecoTheme,
      joseAccessory,
      setJoseAccessory,
      inventoryHistory,
    }),
    [
      theme,
      setTheme,
      accentColor,
      setAccentColor,
      decoTheme,
      setDecoTheme,
      joseAccessory,
      setJoseAccessory,
      inventoryHistory,
    ]
  )

  return (
    <ThemeContext.Provider {...props} value={value}>
      {children}
    </ThemeContext.Provider>
  )
}
