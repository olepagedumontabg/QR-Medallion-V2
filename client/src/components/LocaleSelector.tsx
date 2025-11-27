import { Globe } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLocale, useTranslation, SUPPORTED_LOCALES, type SupportedLocale } from "@/hooks/use-locale";
import type { TranslationKey } from "@/lib/translations";

const LOCALE_TRANSLATION_KEYS: Record<SupportedLocale, TranslationKey> = {
  'en-US': 'localeEnUS',
  'en-CA': 'localeEnCA',
  'fr-CA': 'localeFrCA',
};

const LOCALE_SHORT_CODES: Record<SupportedLocale, string> = {
  'en-US': 'EN-US',
  'en-CA': 'EN-CA',
  'fr-CA': 'FR-CA',
};

export function LocaleSelector() {
  const { locale, setLocale } = useLocale();
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="gap-2 text-inherit hover:bg-white/20"
          data-testid="button-locale-selector"
          aria-label={t("changeLanguage")}
        >
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">{LOCALE_SHORT_CODES[locale]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {SUPPORTED_LOCALES.map((loc) => (
          <DropdownMenuItem
            key={loc}
            onClick={() => setLocale(loc)}
            className={loc === locale ? "bg-accent" : ""}
            data-testid={`menu-item-locale-${loc}`}
          >
            <span className="mr-2 font-mono text-xs text-muted-foreground">{LOCALE_SHORT_CODES[loc]}</span>
            {t(LOCALE_TRANSLATION_KEYS[loc])}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
