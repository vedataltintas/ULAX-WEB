import React, { useCallback, useEffect, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { usePlaceAutocomplete } from '../hooks/usePlaceAutocomplete';
import { SelectedAddress } from '../types/logistics';

interface AddressAutocompleteInputProps {
  id: string;
  label: string;
  placeholder: string;
  value: SelectedAddress | null;
  onSelect: (addr: SelectedAddress | null) => void;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
  accentColor: 'blue' | 'emerald';
}

export const AddressAutocompleteInput: React.FC<AddressAutocompleteInputProps> = ({
  id,
  label,
  placeholder,
  value,
  onSelect,
  isPickingOnMap,
  onTogglePickOnMap,
  accentColor,
}) => {
  const placesLib = useMapsLibrary('places');
  const [queryText, setQueryText] = useState(value?.address ?? '');
  const [isOpen, setIsOpen] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    setQueryText(value?.address ?? '');
  }, [value?.address]);

  const shouldSearch = isOpen && queryText.trim() !== (value?.address ?? '').trim();
  const { suggestions, isLoading, error, retry, resetSession } = usePlaceAutocomplete(
    queryText,
    shouldSearch
  );

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      setIsFetchingDetails(true);
      setDetailError(null);
      try {
        const place = suggestion.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) {
          setDetailError('Seçilen konumun koordinat bilgisi alınamadı.');
          setIsFetchingDetails(false);
          return;
        }

        const formatted =
          place.formattedAddress ||
          place.displayName ||
          suggestion.placePrediction.text.text;

        const nextAddr: SelectedAddress = {
          address: formatted,
          lat: loc.lat(),
          lng: loc.lng(),
          placeId: suggestion.placePrediction.placeId,
        };

        setQueryText(formatted);
        setIsOpen(false);
        resetSession();
        onSelect(nextAddr);
      } catch (err) {
        console.error('Place fetchFields hatası:', err);
        setDetailError('Adres detayları alınamadı. Lütfen başka bir öneri seçin.');
      } finally {
        setIsFetchingDetails(false);
      }
    },
    [placesLib, onSelect, resetSession]
  );

  const dotStyle = accentColor === 'blue' ? 'text-blue-700' : 'text-emerald-700';

  return (
    <div className="relative space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-slate-700">
          {label}
        </label>
        <button
          type="button"
          onClick={onTogglePickOnMap}
          className={`inline-flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            isPickingOnMap
              ? 'text-blue-700 underline underline-offset-4'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" />
          {isPickingOnMap ? 'Haritaya Tıklayın...' : 'Haritadan İşaretle'}
        </button>
      </div>

      <div className="relative">
        <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${dotStyle}`} />
        <input
          id={id}
          type="text"
          value={queryText}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setIsOpen(true);
            setDetailError(null);
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-9 pr-9 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 transition-colors"
        />

        {(isLoading || isFetchingDetails) && (
          <Loader2 className="w-4 h-4 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
        )}

        {!isLoading && !isFetchingDetails && queryText && (
          <button
            type="button"
            aria-label="Adresi temizle"
            onClick={() => {
              setQueryText('');
              onSelect(null);
              resetSession();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {value && (
        <div className="text-[11px] font-mono tabular-nums text-slate-500">
          {value.lat.toFixed(5)}, {value.lng.toFixed(5)}
        </div>
      )}

      {(error || detailError) && (
        <div className="text-xs text-red-700 flex items-center justify-between gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          <span>{error || detailError}</span>
          {error && (
            <button
              type="button"
              onClick={retry}
              className="font-semibold underline whitespace-nowrap shrink-0"
            >
              Tekrar Dene
            </button>
          )}
        </div>
      )}

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-30 left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg max-h-60 overflow-y-auto divide-y divide-slate-100">
          {suggestions.map((suggestion) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(suggestion)}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 flex items-start gap-2.5 transition-colors"
                >
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {pred.mainText?.text || pred.text.text}
                    </div>
                    {pred.secondaryText?.text && (
                      <div className="text-xs text-slate-500 truncate">
                        {pred.secondaryText.text}
                      </div>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
