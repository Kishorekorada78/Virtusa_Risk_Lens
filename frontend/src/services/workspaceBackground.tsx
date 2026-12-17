import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'

type Colors = { base: string; glow: string; edge: string; panel: string; chrome: string }
type Palette = { id: string; label: string; category: string; dark: Colors; light: Colors }

function colors(base: string, glow: string, edge: string, panel: string, chrome: string): Colors {
  return { base, glow, edge, panel, chrome }
}

export const WORKSPACE_BACKGROUNDS = [
  { id: 'default', label: 'Classic charcoal', category: 'Neutrals', dark: colors('#101114', '#353638', '#1b1d20', '#24262b', '#181a1e'), light: colors('#f4f5f7', '#dce0e5', '#e8ebef', '#ffffff', '#f8f9fa') },
  { id: 'slate', label: 'Slate', category: 'Neutrals', dark: colors('#101720', '#344458', '#222d3d', '#233141', '#182432'), light: colors('#e9edf3', '#c2cddd', '#d3dce9', '#f8faff', '#e8eef5') },
  { id: 'mist', label: 'Silver mist', category: 'Neutrals', dark: colors('#172023', '#405457', '#28383b', '#2b3c40', '#1e2b2e'), light: colors('#e9f1f1', '#c3d7d8', '#d7e5e6', '#f7ffff', '#e6f0f0') },
  { id: 'ocean', label: 'Ocean blue', category: 'Blue and teal', dark: colors('#081722', '#145466', '#172b47', '#193649', '#102535'), light: colors('#e6f2f6', '#a9dce5', '#c4d8ed', '#f4fcff', '#e2f0f5') },
  { id: 'cobalt', label: 'Cobalt', category: 'Blue and teal', dark: colors('#101b32', '#284e8e', '#1c3155', '#243956', '#182942'), light: colors('#e6efff', '#b3cbfa', '#cfddf7', '#f7faff', '#e2ebfa') },
  { id: 'teal', label: 'Deep teal', category: 'Blue and teal', dark: colors('#092523', '#12665f', '#16413d', '#1b403e', '#102e2c'), light: colors('#e2f5f2', '#a1ddd4', '#c0e4dd', '#f3fffc', '#def1ed') },
  { id: 'forest', label: 'Forest', category: 'Green and earth', dark: colors('#091a14', '#20523c', '#1b3329', '#203a30', '#14271e'), light: colors('#e8f2ea', '#b4d9c1', '#d5e4d2', '#f6fff7', '#e2efe5') },
  { id: 'sage', label: 'Sage', category: 'Green and earth', dark: colors('#182019', '#465842', '#303e2e', '#303e32', '#202b22'), light: colors('#edf2e9', '#c3d4b9', '#dce6d5', '#fbfff8', '#e8efdf') },
  { id: 'sand', label: 'Warm sand', category: 'Green and earth', dark: colors('#201710', '#59402b', '#35291f', '#3b3027', '#2a211b'), light: colors('#f5eee4', '#e7d0ae', '#e9ddd0', '#fffaf4', '#f1e7db') },
  { id: 'amber', label: 'Amber', category: 'Warm and creative', dark: colors('#271b0c', '#67460b', '#403016', '#42331b', '#302313'), light: colors('#fff4db', '#edd28a', '#f1dfb4', '#fffdf3', '#f7ecd1') },
  { id: 'rose', label: 'Rose', category: 'Warm and creative', dark: colors('#28141c', '#643047', '#442432', '#432b36', '#301d27'), light: colors('#fbe9ed', '#efbbcb', '#f1d5df', '#fff8fa', '#f5e4e9') },
  { id: 'plum', label: 'Plum', category: 'Warm and creative', dark: colors('#1b1121', '#593951', '#32233e', '#392b40', '#281c30'), light: colors('#f2eaf2', '#ddc2d9', '#d8d2eb', '#fff8ff', '#ede3ef') },
  { id: 'violet', label: 'Violet', category: 'Warm and creative', dark: colors('#1d1630', '#4c3b79', '#33264f', '#35294d', '#271d3a'), light: colors('#f0eaff', '#cdbbf3', '#ded3f7', '#fbf8ff', '#eae2f8') },
] as const satisfies readonly Palette[]

export const WORKSPACE_FINISHES = [
  { id: 'glass', label: 'Translucent glass', description: 'Softly layered, luminous surfaces' },
  { id: 'clear', label: 'Clear glass', description: 'More background shows through' },
  { id: 'frosted', label: 'Frosted glass', description: 'Diffused light and deeper blur' },
  { id: 'satin', label: 'Satin material', description: 'A soft, gently lit finish' },
  { id: 'opaque', label: 'Opaque', description: 'Solid, quiet surfaces' },
  { id: 'matte', label: 'Matte material', description: 'Flat surfaces with minimal shine' },
  { id: 'layered', label: 'Layered material', description: 'Subtle depth between surfaces' },
  { id: 'contrast', label: 'High contrast', description: 'Stronger separation for readability' },
] as const

export type WorkspaceBackground = typeof WORKSPACE_BACKGROUNDS[number]['id']
export type WorkspaceFinish = typeof WORKSPACE_FINISHES[number]['id']
const BACKGROUND_KEY = 'risklens.preferences.workspace-background'
const FINISH_KEY = 'risklens.preferences.workspace-finish'

function readPreference<T extends string>(key: string, options: readonly { id: T }[], fallback: T): T {
  try {
    const saved = window.localStorage.getItem(key)
    return options.find((item) => item.id === saved)?.id ?? fallback
  } catch {
    return fallback
  }
}

const BackgroundContext = createContext<{
  background: WorkspaceBackground
  setBackground: (value: WorkspaceBackground) => void
  finish: WorkspaceFinish
  setFinish: (value: WorkspaceFinish) => void
} | null>(null)

export function WorkspaceBackgroundProvider({ children }: { children: ReactNode }) {
  const [background, setBackground] = useState<WorkspaceBackground>(() => readPreference(BACKGROUND_KEY, WORKSPACE_BACKGROUNDS, 'default'))
  const [finish, setFinish] = useState<WorkspaceFinish>(() => readPreference(FINISH_KEY, WORKSPACE_FINISHES, 'glass'))
  useLayoutEffect(() => {
    const root = document.documentElement
    const palette = WORKSPACE_BACKGROUNDS.find((item) => item.id === background) ?? WORKSPACE_BACKGROUNDS[0]
    root.dataset.workspaceBackground = background
    root.dataset.workspaceFinish = finish
    for (const mode of ['dark', 'light'] as const) {
      for (const [key, value] of Object.entries(palette[mode])) {
        root.style.setProperty(`--workspace-${mode}-${key}`, value)
      }
    }
    try {
      window.localStorage.setItem(BACKGROUND_KEY, background)
      window.localStorage.setItem(FINISH_KEY, finish)
    } catch {
      // Preferences still apply during this visit.
    }
    return () => {
      delete root.dataset.workspaceBackground
      delete root.dataset.workspaceFinish
      for (const mode of ['dark', 'light']) {
        for (const key of ['base', 'glow', 'edge', 'panel', 'chrome']) root.style.removeProperty(`--workspace-${mode}-${key}`)
      }
    }
  }, [background, finish])
  return <BackgroundContext.Provider value={{ background, setBackground, finish, setFinish }}>{children}</BackgroundContext.Provider>
}

export function useWorkspaceBackground() {
  const context = useContext(BackgroundContext)
  if (!context) throw new Error('Workspace background provider is missing')
  return context
}
