'use client';

import {
  GAINS,
  INSTALL_STEPS,
  PRICE_TYPES,
  RATING_TIERS,
  RELEASED,
  SIZE_TIERS,
  SURGES,
  TOGGLES,
  UPDATED,
  type ToggleKey,
} from '@/lib/filters';
import { STYLES } from '@/lib/dna';
import { formatInstalls, formatNumber, formatPrice } from '@/lib/format';
import { CONTENT_RATINGS, MONETIZATION_TIERS } from '@/lib/types';
import { useExplorer } from '../explorer/ExplorerContext';
import { Pill } from '../ui/Pill';
import { RangeSlider } from '../ui/RangeSlider';
import { CheckRow, ChoicePills, FilterSection, SubLabel, SwitchRow } from './controls';
import { GenreFilter } from './GenreFilter';

const RATING_PILLS = [4.5, 4, 3.5];
const SIZE_CAPS = [50, 150, 300];
/** Slider position 0 means "no minimum"; the last position doubles as "no maximum". */
const INSTALL_MAX = INSTALL_STEPS.length;

function toggled<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function FilterPanel() {
  const { filters: f, summary, prices, actions } = useExplorer();
  const set = actions.setFilters;

  const toggle = (key: ToggleKey, tip: Parameters<typeof SwitchRow>[0]['tip']) => (
    <SwitchRow label={TOGGLES[key]} tip={tip} checked={f[key]} onChange={(on) => set({ [key]: on })} />
  );

  const stepOf = (installs: number | null, fallback: number) =>
    installs === null ? fallback : (INSTALL_STEPS as readonly number[]).indexOf(installs) + 1;

  return (
    <div className="py-1">
      <GenreFilter />

      <FilterSection title="Reality check" tip="reality">
        {toggle('hype', 'hype')}
        {toggle('unhappy', 'unhappy')}
        {toggle('rising', 'rising')}
        {toggle('retention', 'retention')}
      </FilterSection>

      <FilterSection title="Game style" tip="dna">
        <select
          aria-label="Game style"
          value={f.style}
          onChange={(e) => set({ style: e.target.value })}
          className="h-10 w-full rounded-lg border border-control bg-surface px-3 text-sm"
        >
          <option value="">Any style</option>
          {STYLES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </FilterSection>

      <FilterSection title="Growth & Breakout Velocity" tip="growth">
        <SubLabel tip="gain" label="7-day downloads gained">7-day downloads gained</SubLabel>
        <ChoicePills label="7-day downloads gained" value={f.gain} options={GAINS} onChange={(gain) => set({ gain })} />
        <div className="mt-4">
          <SubLabel tip="surge" label="7-day growth surge">7-day growth surge (%)</SubLabel>
          <ChoicePills label="7-day growth surge" value={f.surge} options={SURGES} onChange={(surge) => set({ surge })} />
        </div>
        <div className="mt-3">
          {toggle('viral', 'viral')}
          {toggle('breakout', 'breakout')}
        </div>
      </FilterSection>

      <FilterSection title="Star rating" tip="rating">
        <RangeSlider
          value={[f.ratingMin, f.ratingMax]}
          min={1}
          max={5}
          step={0.1}
          labels={['Minimum star rating', 'Maximum star rating']}
          format={(v) => `${v.toFixed(1)} ★`}
          onCommit={([min, max]) => set({ ratingMin: min, ratingMax: max })}
        />
        <div className="mt-2 flex gap-1.5">
          {RATING_PILLS.map((min) => {
            const active = f.ratingMin === min && f.ratingMax === 5;
            return (
              <Pill key={min} active={active} onClick={() => set({ ratingMin: active ? 1 : min, ratingMax: 5 })}>
                {min.toFixed(1)}+
              </Pill>
            );
          })}
        </div>
      </FilterSection>

      <FilterSection title="Number of ratings" tip="ratingCount">
        <div className="flex flex-wrap gap-1.5">
          {RATING_TIERS.map((t) => (
            <Pill
              key={t.id}
              active={f.ratingTiers.includes(t.id)}
              onClick={() => set({ ratingTiers: toggled(f.ratingTiers, t.id) })}
            >
              {t.label}
            </Pill>
          ))}
        </div>
      </FilterSection>

      <FilterSection title="Downloads" tip="installs">
        <RangeSlider
          value={[stepOf(f.installsMin, 0), stepOf(f.installsMax, INSTALL_MAX)]}
          min={0}
          max={INSTALL_MAX}
          step={1}
          labels={['Minimum downloads', 'Maximum downloads']}
          format={(v, i) =>
            i === 0 && v === 0
              ? 'Any'
              : i === 1 && v === INSTALL_MAX
                ? 'No maximum'
                : formatInstalls(INSTALL_STEPS[Math.max(v, 1) - 1]!)
          }
          onCommit={([min = 0, max = INSTALL_MAX]) =>
            set({
              installsMin: min === 0 ? null : INSTALL_STEPS[min - 1]!,
              // A maximum below the first milestone would match nothing useful.
              installsMax: max === INSTALL_MAX ? null : INSTALL_STEPS[Math.max(max, 1) - 1]!,
            })
          }
        />
      </FilterSection>

      <FilterSection title="Price" tip="price">
        <ChoicePills
          label="Price"
          value={f.priceType}
          options={PRICE_TYPES}
          onChange={(priceType) => set({ priceType, maxPrice: null })}
        />
        {f.priceType === 'paid' && (
          <div className="mt-4">
            <RangeSlider
              value={[Math.min(f.maxPrice ?? prices.max, prices.max)]}
              min={prices.min}
              max={prices.max}
              step={prices.step}
              labels={['Maximum price']}
              format={(v) =>
                v >= prices.max
                  ? `Any price (${formatPrice(prices.max, prices.currency)}+)`
                  : `Up to ${formatPrice(v, prices.currency)}`
              }
              onCommit={([max = prices.max]) => set({ maxPrice: max >= prices.max ? null : max })}
            />
          </div>
        )}
      </FilterSection>

      <FilterSection title="Monetization" tip="monetization">
        {toggle('noAds', 'ads')}
        {toggle('noIap', 'iap')}
        {toggle('playPass', 'playPass')}
        <div className="mt-3">
          <SubLabel tip="tier" label="monetization tiers">Monetization tier</SubLabel>
          <div role="group" aria-label="Monetization tier" className="-mx-1.5">
            {MONETIZATION_TIERS.map((t) => (
              <CheckRow key={t} checked={f.tiers.includes(t)} onChange={() => set({ tiers: toggled(f.tiers, t) })}>
                {t}
              </CheckRow>
            ))}
          </div>
        </div>
      </FilterSection>

      <FilterSection title="Playability" tip="features">
        {toggle('offline', 'offline')}
        {toggle('multiplayer', 'multiplayer')}
        {toggle('controller', 'controller')}
        {toggle('editorsChoice', 'editorsChoice')}
      </FilterSection>

      <FilterSection title="Release date" tip="released">
        <ChoicePills label="Release date" value={f.released} options={RELEASED} onChange={(released) => set({ released })} />
      </FilterSection>

      <FilterSection title="Last updated" tip="updated">
        <ChoicePills label="Last updated" value={f.updated} options={UPDATED} onChange={(updated) => set({ updated })} />
      </FilterSection>

      <FilterSection title="Download size" tip="size">
        {summary && summary.knownSizes < summary.librarySize && (
          <p className="mb-2 text-[13px] text-muted">
            Known for {formatNumber(summary.knownSizes)} of {formatNumber(summary.librarySize)} games. The rest are hidden while a size is chosen.
          </p>
        )}
        <div role="group" aria-label="Download size" className="-mx-1.5">
          {SIZE_TIERS.map((s) => (
            <CheckRow key={s.id} checked={f.sizes.includes(s.id)} onChange={() => set({ sizes: toggled(f.sizes, s.id) })}>
              {s.label}
            </CheckRow>
          ))}
        </div>
        <div className="mt-3">
          <SubLabel tip="size" label="size limit">Or set a limit</SubLabel>
          <div className="flex flex-wrap gap-1.5">
            {SIZE_CAPS.map((mb) => (
              <Pill key={mb} active={f.maxSize === mb} onClick={() => set({ maxSize: f.maxSize === mb ? null : mb })}>
                Under {mb} MB
              </Pill>
            ))}
          </div>
        </div>
      </FilterSection>

      <FilterSection title="Content rating" tip="contentRating">
        <div role="group" aria-label="Content rating" className="-mx-1.5">
          {CONTENT_RATINGS.map((c) => (
            <CheckRow
              key={c}
              checked={f.contentRatings.includes(c)}
              onChange={() => set({ contentRatings: toggled(f.contentRatings, c) })}
            >
              {c}
            </CheckRow>
          ))}
        </div>
      </FilterSection>
    </div>
  );
}
