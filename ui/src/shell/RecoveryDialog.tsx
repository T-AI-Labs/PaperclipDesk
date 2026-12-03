import { useEffect, useState } from 'react'
import { ChevronRight, LoaderCircle, RotateCcw, ServerCrash } from 'lucide-react'
import { toast } from '@/lib/notifications'

import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { type Recovery, answerRecovery, errorMessage, holdOverlay } from '@/lib/client'
import { t } from '@/i18n'

/// Asks what to do once the local server stopped working: start it again or end the app. Only an answer closes it.
export default function RecoveryDialog({ recovery }: { recovery: Recovery | null }) {
  const [answering, setAnswering] = useState<'restart' | 'quit' | null>(null)
  const open = recovery !== null

  useEffect(() => {
    void holdOverlay('recovery', open)
  }, [open])

  function answer(restart: boolean) {
    setAnswering(restart ? 'restart' : 'quit')
    answerRecovery(restart)
      .catch((e: unknown) => toast.error(errorMessage(e)))
      .finally(() => setAnswering(null))
  }

  return (
    <AlertDialog open={open}>
      <AlertDialogContent className="gap-4 sm:max-w-lg" onEscapeKeyDown={(event) => event.preventDefault()}>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-destructive/10 text-destructive">
            <ServerCrash className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <AlertDialogTitle>{t('Lokales Paperclip nicht verfügbar')}</AlertDialogTitle>
            <AlertDialogDescription>
              {recovery?.message} {t('Starte den lokalen Server neu, um fortzufahren.')}
            </AlertDialogDescription>
          </div>
        </div>
        {recovery?.detail && (
          <details className="group rounded-lg border bg-muted/40 text-xs">
            <summary className="flex cursor-pointer list-none items-center gap-1.5 px-3 py-2 font-medium text-muted-foreground select-none hover:text-foreground">
              <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" /> {t('Protokoll')}
            </summary>
            <pre className="max-h-56 overflow-auto border-t px-3 py-2 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-muted-foreground select-text">{recovery.detail}</pre>
          </details>
        )}
        <AlertDialogFooter>
          <Button variant="outline" size="sm" disabled={answering !== null} onClick={() => answer(false)}>
            {answering === 'quit' && <LoaderCircle className="animate-spin" />} {t('Beenden')}
          </Button>
          <Button size="sm" autoFocus disabled={answering !== null} onClick={() => answer(true)}>
            {answering === 'restart' ? <LoaderCircle className="animate-spin" /> : <RotateCcw />} {t('Lokal neu starten')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
