import { t } from '@/i18n'

/// The text an agent has now beside the one that would replace it.
export default function InstructionsCompare({ before, after, label }: { before: string | null; after: string; label: string }) {
  const pane = 'max-h-96 overflow-auto rounded-md border bg-muted/40 p-3 font-mono text-xs break-words whitespace-pre-wrap'
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{t('Bisher')}</span>
        <pre className={pane}>{before ?? t('Nichts hinterlegt.')}</pre>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <pre className={pane}>{after}</pre>
      </div>
    </div>
  )
}
