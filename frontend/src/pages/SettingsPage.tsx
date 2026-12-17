import { useEffect, useState } from 'react'
import { Globe2, Palette, Check } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { WORKSPACE_BACKGROUNDS, WORKSPACE_FINISHES, useWorkspaceBackground } from '@/services/workspaceBackground'

const LANGUAGE_STORAGE_KEY = 'risklens.preferences.language'
const LANGUAGES = [
  { code: 'te', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'ml', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'ta', name: 'Tamil', nativeName: 'தமிழ்' },
] as const

type LanguageCode = (typeof LANGUAGES)[number]['code']

function readLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
    if (LANGUAGES.some((language) => language.code === saved)) return saved as LanguageCode
  } catch {
    // Keep the default language when browser storage is unavailable.
  }
  return 'en'
}

export function SettingsPage() {
  const [language, setLanguage] = useState<LanguageCode>(readLanguage)
  const { background, setBackground, finish, setFinish } = useWorkspaceBackground()
  const selectedPalette = WORKSPACE_BACKGROUNDS.find((item) => item.id === background)!
  const selectedFinish = WORKSPACE_FINISHES.find((item) => item.id === finish)!
  const categories = Array.from(new Set(WORKSPACE_BACKGROUNDS.map((item) => item.category)))

  useEffect(() => {
    document.documentElement.lang = language
  }, [language])

  const updateLanguage = (value: string) => {
    const nextLanguage = value as LanguageCode
    setLanguage(nextLanguage)
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage)
    } catch {
      // The choice remains active for this visit if storage is unavailable.
    }
    const chosen = LANGUAGES.find((item) => item.code === nextLanguage)
    toast.success(`${chosen?.name ?? 'Language'} preference saved.`)
  }

  const selectedLanguage = LANGUAGES.find((item) => item.code === language) ?? LANGUAGES[2]

  return (
    <div className="mx-auto w-full max-w-4xl">
      <PageHeader title="Settings" description="Set your preferences for the care workspace." sampleData={false} />

      <section className="card-surface max-w-2xl p-6 sm:p-8" aria-labelledby="language-settings-title">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Globe2 className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 id="language-settings-title" className="font-heading text-lg font-semibold">Language</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Choose your preferred language. Your selection is saved on this device.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <Label htmlFor="workspace-language">Display language</Label>
          <Select value={language} onValueChange={updateLanguage}>
            <SelectTrigger id="workspace-language" className="w-full sm:max-w-sm" aria-label="Choose display language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="workspace-floating-glass">
              {LANGUAGES.map((item) => (
                <SelectItem key={item.code} value={item.code}>
                  {item.name} · {item.nativeName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted">Current preference: {selectedLanguage.name}</p>
        </div>
      </section>
      <section className="card-surface mt-6 max-w-2xl p-6 sm:p-8" aria-labelledby="background-settings-title">
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-accent-soft text-accent">
            <Palette className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 id="background-settings-title" className="font-heading text-lg font-semibold">Workspace appearance</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">Combine a surface style and colour palette for either workspace. Changes apply in light and dark mode and are saved on this device.</p>
          </div>
        </div>
        <div className="workspace-theme-preview mt-5" data-finish={finish} aria-label="Current appearance preview">
          <div className="workspace-preview-chrome" />
          <div className="workspace-preview-panels"><span /><span /><span /></div>
        </div>
        <p className="mt-2 text-sm font-semibold">{selectedFinish.label} · {selectedPalette.label}</p>
        <fieldset className="mt-6">
          <legend className="mb-3 text-sm font-semibold">Surface style</legend>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {WORKSPACE_FINISHES.map((item) => (
              <label key={item.id} className={`cursor-pointer rounded-control border p-3 focus-within:ring-2 focus-within:ring-accent ${finish === item.id ? 'border-accent bg-accent-soft/40' : 'border-border'}`}>
                <input className="sr-only" type="radio" name="workspace-finish" value={item.id} checked={finish === item.id} onChange={() => setFinish(item.id)} />
                <span className="workspace-finish-sample" data-finish={item.id}><span /></span>
                <span className="mt-2 block text-sm font-semibold">{item.label}</span>
                <span className="block text-xs text-muted">{item.description}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-6 space-y-5">
          <legend className="mb-3 text-sm font-semibold">Colour palette</legend>
          {categories.map((category) => <div key={category}>
            <p className="mb-2 text-xs font-semibold text-muted">{category}</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {WORKSPACE_BACKGROUNDS.filter((item) => item.category === category).map((item) => (
                <label key={item.id} className={`flex cursor-pointer flex-col items-center gap-2 rounded-control border px-2 py-3 text-center focus-within:ring-2 focus-within:ring-accent ${background === item.id ? 'border-accent bg-accent-soft/40' : 'border-border'}`}>
                  <input className="sr-only" type="radio" name="workspace-background" value={item.id} checked={background === item.id} onChange={() => setBackground(item.id)} />
                  <span className="workspace-palette-swatch" style={{ background: `conic-gradient(from 90deg, ${item.dark.glow} 0 50%, ${item.light.glow} 50% 75%, ${item.dark.edge} 75% 100%)` }}>
                    {background === item.id && <Check className="h-4 w-4" aria-hidden />}
                  </span>
                  <span className="text-xs font-medium">{item.label}</span>
                </label>
              ))}
            </div>
          </div>)}
        </fieldset>
      </section>
    </div>
  )
}
