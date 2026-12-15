import { useEffect, useState } from 'react'
import { Globe2 } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/common/PageHeader'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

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
    </div>
  )
}
