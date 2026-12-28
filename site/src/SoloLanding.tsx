import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Github,
  KeyRound,
  LayoutDashboard,
  Rocket,
  ShieldCheck,
  Terminal,
  Wallet,
} from 'lucide-react';

const INSTALL_COMMAND =
  'npx skills add https://github.com/WeaveFox/Solo --skill opc-launcher';
const GITHUB_URL = 'https://github.com/WeaveFox/Solo';
const OPEN_URL = 'https://www.weavefox.cn/open';
const API_KEYS_URL = 'https://www.weavefox.cn/vault/open/api-keys';
const VIBE_PAY_URL = 'https://www.weavefox.cn/vibe-pay';
const VIBE_PAY_PAGE_URL = 'https://www.weavefox.cn/vibe-pay';

// 与主站 weavefox.cn 共用同一品牌图标资源
const LOGO_ICON_URL =
  'https://mdn.alipayobjects.com/huamei_4qpv3u/afts/img/RAWoRKSLjPgAAAAAQCAAAAgAeocTAQFr/original';

// 案例区块先隐藏，补齐案例后再打开。
const SHOW_CASES = false;

const STATS = [
  { value: '1', label: 'Agent Skill + SDK' },
  { value: '11', label: '产品场景' },
  { value: '10+', label: '云服务' },
  { value: '¥', label: 'Vibe Pay 支付' },
];

const PILLARS = [
  {
    no: '01',
    kicker: 'SHIP',
    title: '能上线',
    en: 'Ship a real URL.',
    desc: '从一句话到公网可访问的地址：需求对齐、接云服务、构建、验证、部署，一条链路走完。',
    foot: '从一句话到线上 URL',
    icon: Rocket,
  },
  {
    no: '02',
    kicker: 'RUN',
    title: '能运营',
    en: 'Not a demo.',
    desc: '自带账号、权限、后台、数据、文件、通知，能真正运营，不是只能看的页面。',
    foot: '账号 · 权限 · 后台 · 数据',
    icon: LayoutDashboard,
  },
  {
    no: '03',
    kicker: 'VERIFY',
    title: '不做歪',
    en: 'Verified, not vibes.',
    desc: '不懂技术也能避开权限、删除、配额、异步这些坑；验证通过才算完成。',
    foot: '4 道验证门禁',
    icon: ShieldCheck,
  },
];

const STEPS = [
  {
    no: '01',
    title: '问清需求',
    en: 'ALIGN SCOPE',
    desc: '用白话问清产品、用户、权限、数据、支付；不抛框架菜单。',
  },
  {
    no: '02',
    title: '做出来',
    en: 'BUILD & WIRE',
    desc: '默认栈 + WeaveFox Cloud，数据库、登录、存储、AI、支付按需接。',
  },
  {
    no: '03',
    title: '验证通过',
    en: 'VERIFY',
    desc: '类型检查、生产构建、运行时冒烟、密钥扫描。',
  },
  {
    no: '04',
    title: '发布上线',
    en: 'SHIP',
    desc: '部署 WeaveFox Pages，交付线上 URL、后台入口和后续管理方式。',
  },
];

const CASES = [
  {
    tag: 'MAP ILLUSTRATION',
    mark: 'PM',
    title: 'PrettyMaps',
    desc: 'Turns OpenStreetMap data into map illustrations.',
    live: 'https://prettymaps.app.weavefox.cn/',
    source: 'https://github.com/hustcc/prettymaps',
    cover: 'linear-gradient(135deg, #173d2a 0%, #0d2a20 55%, #08080a 100%)',
    accent: 'text-[#5aa9ff]',
  },
  {
    tag: 'ANNUAL REPORT',
    mark: '26',
    title: 'WeaveFox 2026 Annual Report',
    desc: 'A year in review for WeaveFox creators.',
    live: 'https://annual.app.weavefox.cn/',
    source: 'https://github.com/WeaveFox/annual-2026',
    cover: 'linear-gradient(135deg, #3a2414 0%, #24170e 55%, #08080a 100%)',
    accent: 'text-[#ffb86b]',
  },
];

const INSTALL_STEPS = [
  {
    no: '01',
    title: '安装 Skill',
    desc: '运行上面的命令，给你的 AI Agent 安装 opc-launcher 技能。',
  },
  {
    no: '02',
    title: '创建 API Key',
    desc: '前往 WeaveFox 开放能力页面，创建一个 API Key。',
  },
  {
    no: '03',
    title: '授权，开始做产品',
    desc: '用 API Key 授权你的 AI Agent，然后告诉它你想做什么。',
  },
];

const QR_PATTERN = [
  '11111110111',
  '10000010001',
  '10111010101',
  '10111010001',
  '10111010111',
  '10000010000',
  '11111110101',
  '00000000101',
  '11010111101',
  '10010100001',
  '11110101111',
];

function InstallCommand({ className = '' }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard is unavailable in some insecure contexts.
    }
  };

  return (
    <div
      className={`rounded-2xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm ${className}`}
    >
      <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-white/35">
        <Terminal className="size-3.5" />
        <span>install</span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-4">
        <code className="min-w-0 overflow-x-auto break-all font-mono text-[12px] text-white/85 sm:whitespace-nowrap sm:text-[13px]">
          <span className="mr-2 text-[#5aa9ff]">$</span>
          {INSTALL_COMMAND}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? '已复制安装命令' : '复制安装命令'}
          className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-white/50 transition-colors hover:border-[#5aa9ff]/40 hover:text-[#5aa9ff]"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        </button>
      </div>
    </div>
  );
}

function QrMark() {
  return (
    <div
      className="grid aspect-square w-28 shrink-0 grid-cols-11 gap-[2px] rounded-xl bg-white p-2 sm:w-32"
      aria-hidden="true"
    >
      {QR_PATTERN.flatMap((row, rowIndex) =>
        row.split('').map((cell, cellIndex) => (
          <span
            key={`${rowIndex}-${cellIndex}`}
            className={cell === '1' ? 'rounded-[1px] bg-[#08080a]' : 'bg-transparent'}
          />
        )),
      )}
    </div>
  );
}

function TerminalCard() {
  return (
    <div className="relative mx-auto w-full min-w-0 max-w-md lg:mx-0">
      <div className="absolute -inset-6 -z-10 rounded-[2rem] bg-[#5aa9ff]/[0.06] blur-2xl" />
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d10] shadow-2xl shadow-black/60">
        <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3">
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-white/15" />
          <span className="size-2.5 rounded-full bg-[#5aa9ff]/70" />
          <span className="ml-2 font-mono text-[10px] text-white/30">
            Solo — example session
          </span>
        </div>
        <div className="space-y-2.5 p-5 font-mono text-[11px] leading-relaxed sm:text-[12px]">
          <p className="overflow-x-auto whitespace-nowrap">
            <span className="text-[#5aa9ff]">$</span>{' '}
            <span className="text-white/80">npx skills add ... --skill opc-launcher</span>
          </p>
          <p className="text-white/35">→ opc-launcher installed</p>
          <p className="pt-2">
            <span className="text-white/35">›</span>{' '}
            <span className="text-white/75">build a paid tool for solo founders</span>
          </p>
          <div className="space-y-1.5 pt-2 text-white/60">
            <p>
              <span className="text-[#5aa9ff]">✓</span> scope aligned
            </p>
            <p>
              <span className="text-[#5aa9ff]">✓</span> cloud services wired
            </p>
            <p>
              <span className="text-[#5aa9ff]">✓</span> build passed
            </p>
            <p>
              <span className="text-[#5aa9ff]">✓</span> smoke verified
            </p>
            <p>
              <span className="text-[#5aa9ff]">✓</span> deployed
            </p>
          </div>
          <div className="mt-4 break-words rounded-lg border border-[#5aa9ff]/20 bg-[#5aa9ff]/[0.06] px-3 py-2 text-[11px] text-white/75">
            <span className="text-white/35">live →</span>{' '}
            https://your-product.app.weavefox.cn
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SoloLanding() {
  return (
    <div className="min-h-screen overflow-x-hidden scroll-smooth bg-[#08080a] text-white selection:bg-[#5aa9ff] selection:text-[#08080a]">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.08] bg-[#08080a]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <a
            href="/"
            className="flex items-center gap-2 font-mono text-sm font-semibold tracking-tight text-white"
          >
            <img
              src={LOGO_ICON_URL}
              alt="WeaveFox"
              width={32}
              height={32}
              className="size-8 rounded-lg"
            />
            <span>Solo</span>
            <span className="hidden text-white/30 sm:inline">/ by WeaveFox</span>
          </a>

          <nav className="hidden items-center gap-7 text-sm text-white/50 md:flex">
            <a className="transition-colors hover:text-white" href="#why">
              Why Solo
            </a>
            <a className="transition-colors hover:text-white" href="#flow">
              How it works
            </a>
            <a className="transition-colors hover:text-white" href="#pay">
              Get paid
            </a>
            {SHOW_CASES && (
              <a className="transition-colors hover:text-white" href="#cases">
                Cases
              </a>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 font-mono text-[11px] text-white/65 transition-colors hover:border-white/25 hover:text-white sm:inline-flex"
            >
              <Github className="size-3.5" />
              GitHub
            </a>
            <a
              href="#install"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#5aa9ff] px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#08080a] transition-transform hover:scale-[1.03]"
            >
              Install
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.07) 1px, transparent 1px)',
              backgroundSize: '64px 64px',
              maskImage: 'linear-gradient(to bottom, black, transparent 85%)',
              WebkitMaskImage: 'linear-gradient(to bottom, black, transparent 85%)',
            }}
          />
          <div className="pointer-events-none absolute -right-40 top-0 h-[620px] w-[620px] rounded-full bg-[#5aa9ff]/[0.08] blur-[140px]" />
          <div className="pointer-events-none absolute -left-40 top-80 h-[420px] w-[420px] rounded-full bg-[#6ee7ff]/[0.05] blur-[120px]" />

          <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-32 sm:pt-40">
            <div className="grid gap-14 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/55">
                  <span className="size-1.5 rounded-full bg-[#5aa9ff]" />
                  Open source · MIT · Agent Skill + SDK
                </div>

                <h1 className="mt-8 font-semibold tracking-[-0.055em]">
                  <span className="block text-[clamp(3.2rem,8.4vw,7rem)] leading-[0.86] text-white">
                    Build solo.
                  </span>
                  <span className="block text-[clamp(3.2rem,8.4vw,7rem)] leading-[0.86] text-[#5aa9ff]">
                    Ship live.
                  </span>
                  <span className="block text-[clamp(3.2rem,8.4vw,7rem)] leading-[0.86] text-white/30">
                    Get paid.
                  </span>
                </h1>

                <p className="mt-7 text-balance text-xl font-medium tracking-tight text-white/85 sm:text-2xl">
                  一个人，把想法做成产品，快速上线、跑通收款。
                </p>
                <p className="mt-4 max-w-xl text-pretty text-sm leading-7 text-white/50 sm:text-base">
                  Solo 是面向超级个体的全栈交付引擎：用一个 Agent Skill + SDK，从一句话走到公网可访问、能运营、能收钱的小产品。
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <a
                    href="#install"
                    className="inline-flex items-center gap-2 rounded-full bg-[#5aa9ff] px-5 py-2.5 text-sm font-semibold text-[#08080a] transition-transform hover:scale-[1.03]"
                  >
                    立即开始
                  </a>
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-white/80 transition-colors hover:border-white/30 hover:text-white"
                  >
                    <Github className="size-4" />
                    Star on GitHub
                  </a>
                </div>

                <InstallCommand className="mt-9 max-w-xl" />
              </div>

              <TerminalCard />
            </div>
          </div>
        </section>

        <section className="border-y border-white/10 bg-white/[0.015]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px bg-white/10 sm:grid-cols-4">
            {STATS.map((stat) => (
              <div key={stat.label} className="bg-[#08080a] px-5 py-6 sm:px-8">
                <p className="font-mono text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {stat.value}
                </p>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/35 sm:text-[11px]">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="why" className="scroll-mt-24 border-b border-white/10 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#5aa9ff]">
                  01 / Why Solo
                </p>
                <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                  不是生成代码，
                  <br />
                  是交付一个能跑的小产品。
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-6 text-white/45">
                大多数人卡住的地方，不是想法，而是从“写出来”到“能上线、能运营”之间的工程判断。
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.no}
                    className="group relative flex flex-col rounded-2xl border border-white/10 bg-white/[0.025] p-6 transition-colors hover:border-[#5aa9ff]/40 hover:bg-[#5aa9ff]/[0.03]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] tracking-[0.18em] text-white/35">
                        {pillar.no} / {pillar.kicker}
                      </span>
                      <Icon className="size-5 text-white/30 transition-colors group-hover:text-[#5aa9ff]" />
                    </div>
                    <h3 className="mt-8 text-2xl font-semibold tracking-tight text-white">
                      {pillar.title}
                    </h3>
                    <p className="mt-1 font-mono text-xs text-[#5aa9ff]">{pillar.en}</p>
                    <p className="mt-4 flex-1 text-sm leading-6 text-white/55">
                      {pillar.desc}
                    </p>
                    <p className="mt-6 border-t border-white/10 pt-4 font-mono text-[10px] text-white/35">
                      {pillar.foot}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="flow" className="scroll-mt-24 border-b border-white/10 py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#5aa9ff]">
              02 / How it works
            </p>
            <h2 className="mt-4 max-w-2xl text-balance text-2xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
              四个阶段，从想法走到线上。
            </h2>

            <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step) => (
                <div key={step.no} className="bg-[#08080a] p-6">
                  <span className="font-mono text-4xl font-semibold tracking-tighter text-white/10">
                    {step.no}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-tight text-white">
                    {step.title}
                  </h3>
                  <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
                    {step.en}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-white/45">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          id="pay"
          className="relative scroll-mt-24 overflow-hidden border-b border-white/10 py-20 sm:py-28"
        >
          <div className="pointer-events-none absolute right-0 top-1/2 h-[420px] w-[420px] -translate-y-1/2 rounded-full bg-[#5aa9ff]/[0.06] blur-[120px]" />

          <div className="relative mx-auto max-w-6xl px-5">
            <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.22em] text-[#5aa9ff]">
                  <Wallet className="size-3.5" />
                  03 / The next loop
                </p>
                <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                  产品跑通了，
                  <br />
                  <span className="text-[#5aa9ff]">就接上收款。</span>
                </h2>
                <p className="mt-5 max-w-xl text-sm leading-7 text-white/50 sm:text-base">
                  接入支付宝 AI 付（Vibe Pay）：下单、确认支付、交付权益或扣配额，一条链路完成收款。支付不是入门门槛，是产品跑通之后的变现闭环。
                </p>

                <ul className="mt-7 space-y-3 text-sm text-white/65">
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#5aa9ff]" />
                    <span>个人也能收款，无需企业资质；买断、时长包、次数包 / 积分包都能卖</span>
                  </li>
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#5aa9ff]" />
                    <span>下单 → 展示二维码/链接 → 确认支付 → 交付或扣配额</span>
                  </li>
                  <li className="flex gap-3">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#5aa9ff]" />
                    <span>自带商品、订单、权益管理后台；确认到账后才交付，不会重复扣款或重复开通</span>
                  </li>
                </ul>

                <p className="mt-5 max-w-xl text-xs leading-5 text-white/35">
                  商品和价格统一配置，接入时自动读取。
                </p>

                <a
                  href={VIBE_PAY_PAGE_URL}
                  className="mt-7 inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-mono text-xs text-white/80 transition-colors hover:border-[#5aa9ff]/40 hover:text-[#5aa9ff]"
                >
                  了解 Vibe Pay
                  <ArrowUpRight className="size-3.5" />
                </a>
              </div>

              <div className="relative mx-auto w-full max-w-md">
                <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-[#5aa9ff]/[0.05] blur-2xl" />
                <div className="rounded-3xl border border-white/10 bg-[#0d0d10] p-6 shadow-2xl shadow-black/50">
                  <div className="flex items-center justify-between font-mono text-[10px] text-white/35">
                    <span>ORDER · vp_8f2c…</span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5aa9ff]/10 px-2 py-1 text-[#5aa9ff]">
                      <span className="size-1.5 rounded-full bg-[#5aa9ff]" />
                      PAID
                    </span>
                  </div>

                  <div className="mt-6 flex items-center gap-5">
                    <QrMark />
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/35">
                        amount
                      </p>
                      <p className="mt-1 text-3xl font-semibold tracking-tight text-white">
                        ¥ 29.00
                      </p>
                      <p className="mt-2 text-xs text-white/45">
                        Vibe Pay · 买断
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 space-y-2 rounded-xl border border-white/10 bg-white/[0.03] p-4 font-mono text-[11px] text-white/55">
                    <p>
                      <span className="text-[#5aa9ff]">✓</span> payment confirmed
                    </p>
                    <p>
                      <span className="text-[#5aa9ff]">✓</span> entitlement granted
                    </p>
                    <p>
                      <span className="text-[#5aa9ff]">✓</span> order recorded
                    </p>
                  </div>

                  <p className="mt-4 font-mono text-[10px] text-white/25">
                    illustrative UI · not a real order
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {SHOW_CASES && (
          <section id="cases" className="scroll-mt-24 border-b border-white/10 py-20 sm:py-28">
            <div className="mx-auto max-w-6xl px-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#5aa9ff]">
                04 / Built in the open
              </p>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl">
                Real apps, built solo.
              </h2>

              <div className="mt-10 grid gap-4 md:grid-cols-3">
                {CASES.map((item) => (
                  <article
                    key={item.title}
                    className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]"
                  >
                    <div
                      className="relative flex h-36 items-end p-5"
                      style={{ background: item.cover }}
                    >
                      <div
                        className="absolute inset-0 opacity-30"
                        style={{
                          backgroundImage:
                            'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.35), transparent 45%)',
                        }}
                      />
                      <span className="relative font-mono text-[10px] tracking-[0.2em] text-white/60">
                        {item.tag}
                      </span>
                      <span
                        className={`relative ml-auto font-mono text-4xl font-semibold tracking-tighter ${item.accent}`}
                      >
                        {item.mark}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-xl font-semibold tracking-tight text-white">
                        {item.title}
                      </h3>
                      <p className="mt-2 flex-1 text-sm leading-6 text-white/45">
                        {item.desc}
                      </p>
                      <div className="mt-5 flex items-center gap-4 font-mono text-[11px]">
                        <a
                          href={item.live}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-white/70 transition-colors hover:text-[#5aa9ff]"
                        >
                          Live site
                          <ArrowUpRight className="size-3" />
                        </a>
                        <a
                          href={item.source}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-white/45 transition-colors hover:text-white"
                        >
                          Source
                          <ArrowUpRight className="size-3" />
                        </a>
                      </div>
                    </div>
                  </article>
                ))}

                <a
                  href="#install"
                  className="group flex min-h-[260px] flex-col justify-between rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-6 transition-colors hover:border-[#5aa9ff]/40 hover:bg-[#5aa9ff]/[0.03]"
                >
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#5aa9ff]">
                    YOUR PRODUCT
                  </span>
                  <div>
                    <h3 className="text-2xl font-semibold tracking-tight text-white">
                      Build the next one.
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-white/50">
                      Install the skill and describe what you want to ship.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs text-white/70 transition-colors group-hover:text-[#5aa9ff]">
                    Start building
                  </span>
                </a>
              </div>
            </div>
          </section>
        )}

        <section id="install" className="scroll-mt-24 py-20 sm:py-28">
          <div className="mx-auto max-w-4xl px-5 text-center">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#5aa9ff]">
              {SHOW_CASES ? '05' : '04'} / Install
            </p>
            <h2 className="mt-4 text-4xl font-semibold tracking-[-0.04em] text-white sm:text-6xl">
              装上 Skill，
              <br />
              发布你的<span className="text-[#5aa9ff]">第一个产品</span>。
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-balance text-sm leading-7 text-white/50 sm:text-base">
              MIT 开源，零门槛上手。不用懂代码，把你的想法直接变成现实。
            </p>

            <div className="mx-auto mt-8 max-w-2xl text-left">
              <InstallCommand />
            </div>

            <div className="mx-auto mt-10 grid max-w-3xl gap-4 text-left sm:grid-cols-3">
              {INSTALL_STEPS.map((step) => (
                <div
                  key={step.no}
                  className="rounded-2xl border border-white/10 bg-white/[0.02] p-5"
                >
                  <span className="font-mono text-[10px] tracking-[0.18em] text-[#5aa9ff]">
                    {step.no}
                  </span>
                  <h3 className="mt-3 text-sm font-semibold text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs leading-6 text-white/45">{step.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 flex flex-wrap justify-center gap-3">
              <a
                href={API_KEYS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-[#5aa9ff] px-5 py-2.5 text-sm font-semibold text-[#08080a] transition-transform hover:scale-[1.03]"
              >
                <KeyRound className="size-4" />
                创建 API Key
                <ArrowUpRight className="size-4" />
              </a>
              <a
                href={OPEN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-white/80 transition-colors hover:border-white/30 hover:text-white"
              >
                WeaveFox 开放能力
                <ArrowUpRight className="size-4" />
              </a>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2.5 text-sm text-white/80 transition-colors hover:border-white/30 hover:text-white"
              >
                <Github className="size-4" />
                GitHub
                <ArrowUpRight className="size-4" />
              </a>
            </div>

            <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.16em] text-white/25">
              Open source (MIT) · Cloud hosted on WeaveFox
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-5 text-center text-xs text-white/35 sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex items-center justify-center gap-2.5 font-mono">
            <img
              src={LOGO_ICON_URL}
              alt="WeaveFox"
              width={24}
              height={24}
              className="size-6 rounded-lg"
            />
            <span>Solo / by WeaveFox</span>
          </div>
          <p className="font-mono">Build solo. Ship live. Get paid.</p>
          <div className="flex flex-wrap items-center justify-center gap-5 font-mono sm:justify-start">
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              GitHub
            </a>
            <a
              href={OPEN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              开放能力
            </a>
            <a
              href={VIBE_PAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-white"
            >
              Vibe Pay
            </a>
            <span>MIT</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
