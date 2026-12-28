import React, { useState } from 'react';
import type { Locale } from '../i18n/locales/types';
import { localizeHref } from '../i18n/localizeHref';
import { COPY } from '../lib/content/planningCopy';
import {
  CHECKED, SOURCES, TRAIN_EXAMPLES, SEASON_HISTORY, FAMILY_EXAMPLE, PASS_TOTAL,
  familySubtotal, formatPlanningDate, formatPlanningNok, fjordPath, FJORD_ARTICLES,
  WEEKEND_FJORD_TRAIN,
} from '../lib/content/planningFacts';

const sectionClass = 'my-10 rounded-2xl border border-border bg-card p-5 sm:p-7 text-foreground space-y-4';
const titleClass = 'font-display text-2xl md:text-3xl font-bold text-foreground';
const linkClass = 'text-secondary font-medium underline underline-offset-2 hover:no-underline';
const paragraph = 'text-muted-foreground text-base leading-relaxed';
const OPENING: Record<Locale,string> = { no:'Se åpningstider', en:'Current opening hours', de:'Aktuelle Öffnungszeiten', nl:'Actuele openingstijden', da:'Aktuelle åbningstider', sv:'Aktuella öppettider' };
const buttonClass = 'inline-flex items-center bg-primary text-primary-foreground rounded-full px-5 py-3 font-semibold hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
const cell = 'px-3 py-3 text-left align-top border-b border-border/80';
const numberCell = cell + ' tabular-nums whitespace-nowrap';
const external = (href: string, label: string) => <a href={href} key={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{label}</a>;
const internal = (locale: Locale, href: string, label: string, btn = false) => <a href={localizeHref(href, locale)} key={href} className={btn ? buttonClass : linkClass}>{label}</a>;
const Sources = ({ locale, links }: {locale:Locale; links:React.ReactNode[]}) =>
  <div className="text-sm space-y-2 border-t border-border pt-3">
    <p className="text-muted-foreground">{COPY[locale].source} · {COPY[locale].checked} {formatPlanningDate(CHECKED, locale)}</p>
    <ul className="flex flex-wrap gap-x-4 gap-y-2">{links.map((link, i) => <li key={i}>{link}</li>)}</ul>
  </div>;

export function TrainGuide({ locale }: {locale:Locale}) {
  const c = COPY[locale];
  return <section className={sectionClass} data-planning-guide="train">
    <h2 className={titleClass}>{c.railTitle}</h2>
    <p className={paragraph}>{c.railIntro}</p>
    <h3 className="font-display font-bold text-xl">{c.sampleTitle}</h3>
    <div className="overflow-x-auto -mx-1" tabIndex={0} role="region" aria-label={c.sampleTitle}>
      <table className="w-full text-sm min-w-[35rem]">
        <thead className="bg-muted/50"><tr>{c.table.map(h=><th key={h} scope="col" className={cell}>{h}</th>)}</tr></thead>
        <tbody>{TRAIN_EXAMPLES.map(r=><tr key={r.origin}>
          <th scope="row" className={cell}>{r.origin}</th><td className={numberCell}>{r.departure}</td><td className={numberCell}>{r.connection??'–'}</td><td className={numberCell}>{r.arrival}</td><td className={cell}>{c.days[r.day==='daily'?0:r.day==='exceptSaturday'?1:2]}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className={paragraph}>{c.timetable}</p><p className={paragraph}>{c.transfer}</p><p className={paragraph}>{c.requestStop}</p>
    <h3 className="font-display font-bold text-xl pt-2">{c.stationTitle}</h3>
    <p className={paragraph}>{c.stationBody}</p>
    <div className="flex flex-wrap gap-x-5 gap-y-3">
      {external(SOURCES.walking,c.links[5])}{internal(locale,'/overnatting',c.links[6])}{internal(locale,'/skiutleie',c.links[7])}{internal(locale,'/heiskort',c.links[8])}
    </div>
    <a className={buttonClass} href={SOURCES.entur} target="_blank" rel="noopener noreferrer">{c.links[0]}</a>
    <Sources locale={locale} links={[external(SOURCES.schedules,c.links[1]),external(SOURCES.rauma,c.links[2]),external(SOURCES.dovre,c.links[3]),external(SOURCES.station,c.links[4]),external(SOURCES.sj,'SJ')]} />
  </section>;
}

export function SeasonHistory({ locale }: {locale:Locale}) {
  const c = COPY[locale];
  const evidence = (basis: typeof SEASON_HISTORY[number]['basis']) => {
    if (basis==='archive') return c.basis[0];
    if (basis==='excluded') return c.basis[2];
    if (basis==='ntb2023') return external(SOURCES.ntb2023,c.basis[3]);
    if (basis==='season2024') return external(SOURCES.season2024,c.basis[4]);
    if (basis==='ongoing') return external(SOURCES.association,c.basis[5]);
    return c.basis[1];
  };
  return <section className={sectionClass} data-planning-guide="season-history">
    <h2 className={titleClass}>{c.seasonTitle}</h2>
    <p className={paragraph}>{c.seasonIntro}</p>
    <div className="overflow-x-auto -mx-1" tabIndex={0} role="region" aria-label={c.seasonTitle}>
      <table className="w-full text-sm min-w-[37rem]">
        <thead className="bg-muted/50"><tr>{c.seasonCols.map(h=><th scope="col" className={cell} key={h}>{h}</th>)}</tr></thead>
        <tbody>{SEASON_HISTORY.map(r=><tr key={r.season} className={r.basis==='ongoing'?'bg-muted/35':''}>
          <th scope="row" className={numberCell}>{r.season}</th>
          <td className={numberCell}>{r.first?formatPlanningDate(r.first,locale):'–'}</td>
          <td className={numberCell}>{r.last?formatPlanningDate(r.last,locale):'–'}</td>
          <td className={numberCell}>{r.days??'–'}</td><td className={cell}>{evidence(r.basis)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className={paragraph}>{c.ongoing}</p>
    <p className={paragraph}>{c.seasonMethod}</p>
    <p className={paragraph}>{c.snowNote}</p>
    <Sources locale={locale} links={[external(SOURCES.association,'Norske alpinanlegg og fjelldestinasjoner'),external(SOURCES.ntb2023,'NTB 2023'),external(SOURCES.season2024,'NETT NO 2024/25'),external(SOURCES.snow,'Visit Norway'),internal(locale,'/apningstider',OPENING[locale])]} />
  </section>;
}

const money = (s:string) => s.trim()===''?0:Number(s);
export function FamilyBudget({ locale }: {locale:Locale}) {
  const c = COPY[locale];
  const [values,setValues] = useState(['0','','','','']);
  const vals = values.map(money);
  const total = familySubtotal(vals[0],vals[1],vals[2],vals[3],vals[4]);
  const fmt=(n:number)=>formatPlanningNok(n,locale);
  const rows = [
    [c.familyRows[0],fmt(FAMILY_EXAMPLE.adultPass),fmt(FAMILY_EXAMPLE.adultPass*FAMILY_EXAMPLE.adults)],
    [c.familyRows[1],fmt(FAMILY_EXAMPLE.juniorPass),fmt(FAMILY_EXAMPLE.juniorPass*FAMILY_EXAMPLE.juniors)],
  ];
  return <section className={sectionClass} data-planning-guide="family-budget">
    <h2 className={titleClass}>{c.familyTitle}</h2>
    <p className={paragraph}>{c.familyIntro}</p>
    <dl className="border border-border rounded-xl divide-y divide-border">
      {rows.map(([label,unit,sum])=><div key={label} className="grid grid-cols-[1fr_auto] gap-3 p-3">
        <dt>{label}<br/><span className="text-muted-foreground text-sm">{unit} / 1</span></dt>
        <dd className="font-semibold tabular-nums self-center">{sum}</dd>
      </div>)}
      <div className="grid grid-cols-[1fr_auto] gap-3 p-3 bg-muted/35">
        <dt className="font-semibold">{c.familyRows[2]}</dt><dd className="font-bold text-lg tabular-nums">{fmt(PASS_TOTAL)}</dd>
      </div>
    </dl>
    <p className={paragraph}>{c.familyConditions}</p>
    <a href={localizeHref('/overnatting',locale)} className={buttonClass}>{c.familyLinks[2]}</a>
    <fieldset className="grid gap-3 sm:grid-cols-2 border-t border-border pt-3">
      <legend className="text-lg font-semibold pr-3">{c.optional}</legend>
      {c.fields.map((label,i)=><label key={label} className="flex flex-col gap-1 text-sm font-medium">
        <span>{label}{i===0?' · '+fmt(FAMILY_EXAMPLE.keycard)+' / 1':''}</span>
        <input type="number" inputMode={i===0?'numeric':'decimal'} min={0} max={i===0?4:undefined} step={i===0?1:0.01}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-base" value={values[i]} placeholder="–" onChange={e=>setValues(prev=>prev.map((v,j)=>j===i?e.target.value:v))}/>
      </label>)}
    </fieldset>
    <div className="rounded-xl bg-muted/60 p-4 flex flex-wrap items-baseline justify-between gap-2">
      <span className="font-semibold">{c.estimated}</span><output aria-live="polite" className="font-display text-2xl font-bold tabular-nums" data-budget-total={total}>{fmt(total)}</output>
    </div>
    <p className={paragraph}>{c.excluded}</p>
    <p className={paragraph}>{c.noQuote}</p>
    <Sources locale={locale} links={[
      external(SOURCES.passes,c.familyLinks[0]),external(locale==='no'?SOURCES.shop:'https://bjorli.skiperformance.com/en/store',c.familyLinks[1]),external(SOURCES.rental,c.familyLinks[3]),
      internal(locale,'/fjellkafe',c.familyLinks[4]),internal(locale,'/salgsbetingelser',c.familyLinks[5])
    ]}/>
  </section>;
}

export function FjordRail({locale}:{locale:Locale}) {
  const c = COPY[locale];
  return <section className={sectionClass} data-planning-guide="fjord-rail">
    <h2 className={titleClass}>{c.fjordTripTitle}</h2>
    <dl className="grid gap-2 sm:grid-cols-2">{[WEEKEND_FJORD_TRAIN.out,WEEKEND_FJORD_TRAIN.back].map((time,i)=><div key={time} className="rounded-xl bg-muted/40 border border-border p-3"><dt>{c.fjordLabels[i]}</dt><dd className="text-xl tabular-nums font-semibold">{time}</dd></div>)}</dl>
    <p className={paragraph}>{c.fjordTripBody}</p>
    <a className={buttonClass} href={SOURCES.entur} target="_blank" rel="noopener noreferrer">{c.links[0]}</a>
    <Sources locale={locale} links={[external(SOURCES.schedules,c.fjordLabels[2]),external(SOURCES.gondola,c.fjordLabels[3]),external(SOURCES.fjord,c.fjordLabels[4]),external(SOURCES.roads,c.fjordLabels[5]),external(SOURCES.trollstigen,c.fjordLabels[6])]} />
  </section>;
}

export function FjordLink({locale}:{locale:Locale}) {
  const c = COPY[locale];
  return <section className={sectionClass} data-planning-guide="fjord-link">
    <h2 className={titleClass}>{c.fjordHeading}</h2><p className={paragraph}>{c.fjordNote}</p>
    <a className={buttonClass} href={fjordPath(locale)}>{FJORD_ARTICLES[locale].title}</a>
  </section>;
}

/** Same stable entry IDs in mock CMS, build snapshot and hydrated renderer. */
export function PlanningTipExtra({locale,id}:{locale:Locale;id?:string}) {
  if(id===`tip-${locale}-0`||id===`tip-${locale}-2`) return <><FamilyBudget locale={locale}/><FjordLink locale={locale}/></>;
  if(id===`tip-${locale}-1`) return <><TrainGuide locale={locale}/><FjordLink locale={locale}/></>;
  if(id===`tip-${locale}-4`) return <FjordRail locale={locale}/>;
  return null;
}
