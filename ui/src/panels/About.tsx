import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowUpRight, Bug, FolderGit2, FolderOpen, Scale, type LucideIcon } from 'lucide-react'
import { toast } from '@/lib/notifications'

import { AppMark } from '@/components/app-mark'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { type About, errorMessage, getAbout, openDataFolder, openLicenses, openProjectLink } from '@/lib/client'
import { t } from '@/i18n'

const run = (action: () => Promise<void>) => () => void action().catch((e: unknown) => toast.error(errorMessage(e)))

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <div className="flex min-w-0 items-center gap-1">{children}</div>
    </div>
  )
}

function LinkButton({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" className="h-auto w-full justify-start gap-3 rounded-none px-4 py-3 font-normal first:rounded-t-xl last:rounded-b-xl" onClick={onClick}>
      <Icon className="text-primary" />
      <span className="flex-1 truncate text-left">{label}</span>
      <ArrowUpRight className="text-muted-foreground" />
    </Button>
  )
}

/// The app's identity: versions, where its data lives, the project and the licenses that ship with it.
export default function AboutPanel() {
  const [about, setAbout] = useState<About | null>(null)
  useEffect(() => {
    getAbout()
      .then(setAbout)
      .catch((e: unknown) => toast.error(errorMessage(e)))
  }, [])

  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <AppMark className="size-20 drop-shadow-md" />
        <div className="flex flex-col items-center gap-1.5">
          <h2 className="font-heading text-2xl font-semibold tracking-tight">Paperclip Studio</h2>
          <Badge variant="secondary" className="font-mono">
            {about ? t('Version {version}', { version: about.version }) : '…'}
          </Badge>
        </div>
        <p className="max-w-md text-sm text-balance text-muted-foreground">
          {t('Paperclip Studio macht Paperclip zu einem Windows-Programm: Es startet den Server samt Datenbank selbst oder verbindet sich mit einem Remote – ohne Terminal und ohne Browser-Tab. Open Source unter der MIT-Lizenz, ohne Telemetrie.')}
        </p>
      </div>

      <Card className="py-4">
        <CardContent className="divide-y">
          <Row label="Paperclip Studio">
            <span className="font-mono text-sm">{about?.version ?? '–'}</span>
          </Row>
          <Row label={t('Paperclip-Server')}>
            <span className="font-mono text-sm">{about?.server_version ?? '–'}</span>
          </Row>
          <Row label={t('Datenordner')}>
            <span className="truncate font-mono text-xs text-muted-foreground select-all" title={about?.user_data}>
              {about?.user_data ?? '–'}
            </span>
            <Button variant="ghost" size="icon-sm" aria-label={t('Datenordner öffnen')} title={t('Datenordner öffnen')} onClick={run(openDataFolder)}>
              <FolderOpen />
            </Button>
          </Row>
        </CardContent>
      </Card>

      <Card className="gap-0 divide-y py-0">
        <LinkButton icon={FolderGit2} label={t('Projekt auf GitHub')} onClick={run(() => openProjectLink('repository'))} />
        <LinkButton icon={Bug} label={t('Problem melden')} onClick={run(() => openProjectLink('report_issue'))} />
        <LinkButton icon={Scale} label={t('Lizenzen Dritter')} onClick={run(openLicenses)} />
      </Card>
    </>
  )
}
