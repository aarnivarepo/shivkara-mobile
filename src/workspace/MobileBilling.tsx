import { CreditCard, Receipt, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Action, Card, Choices, Heading, Note, Page, Result, Row, Segmented, Sheet, styles, useRemote } from './NativeUI';
import { displayStatus, type NativeApi } from './native-api';
import { color, font, tones } from './theme';

const tabs = [
  { id: 'overview', label: 'Overview' }, { id: 'plans', label: 'Plans' },
  { id: 'credits', label: 'Credits' }, { id: 'invoices', label: 'Invoices' },
] as const;
type Tab = typeof tabs[number]['id'];
const filters = [
  { id: 'all', label: 'All invoices' }, { id: 'subscription', label: 'Plan payments' }, { id: 'credits', label: 'Credit purchases' },
] as const;
type Filter = typeof filters[number]['id'];
type Plan = { id: string; name: string; priceCAD: number; monthlyCredits: number; features: string[]; available: boolean };
type Catalog = {
  subscription: { plan: string; status: string; currentPeriodEnd: string | null; cancelledAt: string | null; priceCAD: number } | null;
  plans: Plan[];
  packs: { id: string; credits: number; priceCAD: number }[];
};
type Balance = {
  plan: string; subscriptionStatus: string | null; balance: number; usedThisMonth: number;
  monthlyAllowance: number; monthlyRemaining: number; additionalCredits: number;
  period?: { start: string; end: string; timezone: string };
};
type Invoice = {
  id: string; number: string | null; description: string | null; createdAt: string; paidAt: string | null;
  currency: string; amountCents: number; status: string;
};
type History = { invoices: Invoice[]; total: number; page: number; pageSize: number };

const number = (value: number) => value.toLocaleString();
function money(cents: number, currency = 'CAD') {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'code' }).format(cents / 100);
}
function date(value: string, timezone?: string) {
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: timezone }).format(new Date(value));
}
const periodDate = (value: string) => date(`${value}T00:00:00Z`, 'UTC');

export function MobileBilling({ api, initialTab, onBack }: { api: NativeApi; initialTab?: string; onBack: () => void }) {
  const [tab, setTab] = useState<Tab>(tabs.find(item => item.id === initialTab)?.id ?? 'overview');
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const catalog = useRemote<Catalog>(api, tab === 'invoices' ? null : '/api/billing/catalog');
  const balance = useRemote<Balance>(api, tab === 'overview' || tab === 'credits' || tab === 'invoices' ? '/api/credits/summary' : null);
  const invoices = useRemote<History>(api, tab === 'invoices' ? `/api/billing/invoices?kind=${filter}&page=${page}` : null);
  const subscription = catalog.data?.subscription;
  const planId = subscription?.plan ?? balance.data?.plan;
  const timeZone = balance.data?.period?.timezone;
  const currentPlan = catalog.data?.plans.find(plan => plan.id === planId);
  const pageCount = invoices.data ? Math.max(1, Math.ceil(invoices.data.total / invoices.data.pageSize)) : 1;

  return <Page title="Subscription & billing" onBack={onBack} compact>
    <Segmented options={tabs} value={tab} onChange={setTab} compact/>
    {tab !== 'invoices' && <Result loading={catalog.loading} error={catalog.error} onRetry={catalog.refresh}/>}
    {tab === 'overview' && <>
      {planId && <Card tone="violet" style={layout.summary}>
        <View style={layout.line}><Note>Current plan</Note><CreditCard size={19} color={color.purple}/></View>
        <View style={layout.line}>
          <Text accessibilityRole="header" style={layout.planName}>{currentPlan?.name ?? (planId === 'trial' ? 'Free' : displayStatus(planId))}</Text>
          {(subscription?.status || balance.data?.subscriptionStatus) && <Note>{displayStatus(subscription?.status ?? balance.data?.subscriptionStatus ?? '')}</Note>}
        </View>
        {subscription && subscription.priceCAD > 0 && <Note>{money(subscription.priceCAD)} per month</Note>}
        {subscription?.currentPeriodEnd && <Note>{subscription.cancelledAt ? 'Access ends' : 'Current period ends'} {date(subscription.currentPeriodEnd, timeZone)}</Note>}
      </Card>}
      <Result loading={balance.loading} error={balance.error} onRetry={balance.refresh}/>
      {balance.data && <CreditSummary balance={balance.data}/>}
      <Row title="Compare plans" icon={<CreditCard size={20} color={tones.violet.ink}/>} onPress={() => setTab('plans')}/>
      <Row title="View credit packs" icon={<Sparkles size={20} color={tones.sun.ink}/>} tone="sun" onPress={() => setTab('credits')}/>
      <Row title="Payment history" icon={<Receipt size={20} color={tones.sage.ink}/>} tone="sage" onPress={() => setTab('invoices')}/>
    </>}
    {tab === 'plans' && catalog.data && <>
      <Card tone="violet"><Heading>Plans & upgrades</Heading><Note>In-app plan changes are unavailable. Prices below are for the website.</Note></Card>
      {catalog.data.plans.map(plan => <Card key={plan.id} tone={plan.id === planId ? 'violet' : undefined}>
        <View style={layout.line}>
          <Heading>{plan.name}</Heading>
          {plan.id === planId && <Text style={layout.badge}>Current plan</Text>}
        </View>
        {plan.available && <Text style={layout.value}>{plan.priceCAD ? `${money(plan.priceCAD)} / month` : 'Free'}</Text>}
        <Note>{number(plan.monthlyCredits)} AI credits per month</Note>
        {plan.features.filter(feature => !/^\s*[\d,]+\s+(credits|tokens)\s*\//i.test(feature)).map(feature => <Note key={feature}>• {feature}</Note>)}
      </Card>)}
    </>}
    {tab === 'credits' && <>
      <Result loading={balance.loading} error={balance.error} onRetry={balance.refresh}/>
      {balance.data && <CreditSummary balance={balance.data}/>}
      {catalog.data && <>
        <Card tone="sun"><Heading>Credit packs</Heading><Note>In-app credit purchases are unavailable. Prices below are for the website.</Note></Card>
        {catalog.data.packs.map(pack => <Card key={pack.id}>
          <View style={layout.line}><Heading>{number(pack.credits)} AI credits</Heading><Text style={layout.value}>{money(pack.priceCAD)}</Text></View>
        </Card>)}
      </>}
    </>}
    {tab === 'invoices' && <>
      <Choices options={filters} value={filter} onChange={value => { setFilter(value); setPage(1); }} compact/>
      <Result loading={invoices.loading} error={invoices.error} onRetry={invoices.refresh}/>
      {invoices.data?.invoices.length === 0 && <Card><Note>No payments match this filter.</Note></Card>}
      {invoices.data?.invoices.map(invoice => <Row key={invoice.id} title={invoice.description || invoice.number || 'Invoice'}
        detail={`${date(invoice.paidAt ?? invoice.createdAt, timeZone)} · ${money(invoice.amountCents, invoice.currency)} · ${displayStatus(invoice.status)}`}
        icon={<Receipt size={18} color={tones.violet.ink}/>} onPress={() => setDetail(invoice)}/>)}
      {pageCount > 1 && <Card>
        <Note>Page {page} of {pageCount}</Note>
        <View style={layout.line}>
          <Action label="Previous" disabled={page <= 1} onPress={() => setPage(page - 1)} flex compact/>
          <Action label="Next" disabled={page >= pageCount} onPress={() => setPage(page + 1)} flex compact/>
        </View>
      </Card>}
    </>}
    {detail && <Sheet title="Invoice details" onClose={() => setDetail(null)} footer={<Action label="Done" onPress={() => setDetail(null)} variant="primary" flex/>}>
      <Card>
        <Heading>{detail.description || 'Payment'}</Heading>
        {detail.number && <Note>{detail.number}</Note>}
        <Text style={layout.value}>{money(detail.amountCents, detail.currency)}</Text>
        <Note>{displayStatus(detail.status)} · {date(detail.paidAt ?? detail.createdAt, timeZone)}</Note>
      </Card>
    </Sheet>}
  </Page>;
}

function CreditSummary({ balance }: { balance: Balance }) {
  return <Card tone="sun">
    <Heading>{number(balance.balance)} credits available</Heading>
    <Note>{number(balance.usedThisMonth)} used this month · {number(balance.monthlyAllowance)} monthly allowance</Note>
    <Note>{number(balance.monthlyRemaining)} included · {number(balance.additionalCredits)} additional</Note>
    {balance.period && <Note>{periodDate(balance.period.start)} – {periodDate(balance.period.end)}</Note>}
  </Card>;
}

const layout = StyleSheet.create({
  summary: { padding: 15, borderRadius: 18 },
  planName: { color: color.ink, fontFamily: font.bold, fontSize: 26, lineHeight: 31, letterSpacing: -.65 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  value: { ...styles.rowTitle, color: color.purple },
  badge: { backgroundColor: color.sky, color: color.ink, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, fontFamily: font.semibold, fontSize: 12 },
});
