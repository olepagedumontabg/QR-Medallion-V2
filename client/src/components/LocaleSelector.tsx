import { ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useLocale, useTranslation, SUPPORTED_LOCALES, type SupportedLocale } from "@/hooks/use-locale";
import type { TranslationKey } from "@/lib/translations";

// Text to display in the dropdown menu items
const LOCALE_LABELS: Record<SupportedLocale, string> = {
  'en-US': 'English',
  'en-CA': 'English',
  'fr-CA': 'Français',
};

// Text to display on the trigger button (short codes)
const TRIGGER_LABELS: Record<SupportedLocale, string> = {
  'en-US': 'en',
  'en-CA': 'en',
  'fr-CA': 'fr',
};

// Flag URLs
const LOCALE_FLAGS: Record<SupportedLocale, string> = {
  'en-US': 'https://res.cloudinary.com/american-bath-group/image/upload/v1621534606/websites-product-info-and-content/shared/website-icons/languagedropdown-flagusa.png',
  'en-CA': 'https://res.cloudinary.com/american-bath-group/image/upload/v1621534606/websites-product-info-and-content/shared/website-icons/languagedropdown-flagca.png',
  'fr-CA': 'https://res.cloudinary.com/american-bath-group/image/upload/v1621534606/websites-product-info-and-content/shared/website-icons/languagedropdown-flagca.png',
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
          // Changed: "px-2" -> "px-0" to remove the 8px horizontal padding
          className="gap-2 text-inherit hover:bg-black/5 px-0"
          data-testid="button-locale-selector"
          aria-label={t("changeLanguage")}
        >
          {/* Trigger Layout: Text | Flag | Chevron */}
          <span className="uppercase text-sm font-medium">
            {TRIGGER_LABELS[locale]}
          </span>

          <img 
            src={LOCALE_FLAGS[locale]} 
            alt={locale} 
            className="h-5 w-auto object-contain"
          />

          <ChevronDown className="h-3 w-3 opacity-50" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-[150px]">
        {SUPPORTED_LOCALES.map((loc) => (
          <DropdownMenuItem
            key={loc}
            onClick={() => setLocale(loc)}
            className={`flex justify-between items-center cursor-pointer ${
              loc === locale ? "bg-accent font-medium" : ""
            }`}
            data-testid={`menu-item-locale-${loc}`}
          >
            {/* Menu Item Layout: Full Name | Flag */}
            <span>{LOCALE_LABELS[loc]}</span>

            <img 
              src={LOCALE_FLAGS[loc]} 
              alt={loc} 
              className="h-5 w-auto object-contain ml-2"
            />
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}