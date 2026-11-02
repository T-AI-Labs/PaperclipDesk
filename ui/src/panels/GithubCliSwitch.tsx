import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'

export default function GithubCliSwitch({ keys, on, disabled, onChange }: { keys: string[]; on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
  if (keys.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <Switch id="github-cli" checked={on} disabled={disabled} onCheckedChange={onChange} />
        <Label htmlFor="github-cli">{t('{keys} aus der GitHub CLI übernehmen', { keys: keys.join(', ') })}</Label>
      </div>
      <p className="text-xs text-muted-foreground">{t('Die App holt das Token erst beim Import von der GitHub CLI; Paperclip legt daraus ein Secret an.')}</p>
    </div>
  )
}
