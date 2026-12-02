import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { type CompanyChoice, menuAction } from '@/lib/client'
import { t } from '@/i18n'

/// The company a page of the app works on; Paperclip switches along with it, so the page and Paperclip never disagree.
export default function CompanyPicker({ companies }: { companies: CompanyChoice[] }) {
  return (
    <Select value={companies.find((known) => known.current)?.id ?? ''} onValueChange={(id) => void menuAction(`company.${id}`)}>
      <SelectTrigger size="sm" aria-label={t('Firma')} className="h-8 w-56">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {companies.map((known) => (
          <SelectItem key={known.id} value={known.id}>
            {known.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
