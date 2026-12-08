import type { ReactNode } from "react";
import { BRAND } from "../brand";
import type { DocProps } from "./DocDialog";

/* ───── check these before launch ───── */
const SUPPORT_URL = ""; // donation / sponsor link. Leave empty to hide the button.
const UPDATED = "8 December 2026";
const GOVERNING_LAW = "India";

const NAME = `${BRAND.a} ${BRAND.b}`;
const EMAIL = BRAND.email;

const L = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc space-y-1.5 pl-5 marker:text-[#2f8f6f]">
    {items.map((t, i) => <li key={i}>{t}</li>)}
  </ul>
);
const Mail = () => <a className="text-mint underline underline-offset-4 hover:text-white" href={`mailto:${EMAIL}`}>{EMAIL}</a>;
const B = ({ children }: { children: ReactNode }) => <strong className="font-medium text-[#d2fff0]">{children}</strong>;

const privacy: DocProps = {
  title: "Privacy policy",
  meta: `Last updated ${UPDATED}`,
  intro: `We built ${NAME} to be played, not to collect data about you. This page explains, in plain language, what the game stores, why, and what control you have.`,
  sections: [
    {
      id: "short", title: "The short version",
      body: <L items={[
        <>You can play <B>without creating an account</B>.</>,
        <>We <B>never sell</B> your personal data.</>,
        <>Your settings live <B>on your device</B>, in your browser.</>,
        "We measure overall usage in aggregate to keep the game fast and stable.",
      ]} />,
    },
    {
      id: "collect", title: "What we collect",
      body: <>
        <p><B>Stored on your device.</B> Your settings (such as text size, display style and sound levels), saved in your browser's local storage so the game remembers them next time.</p>
        <p><B>Technical data.</B> Like any website, our servers and hosting provider receive standard request data: IP address, browser and device type, and pages requested. We use it to deliver the game, prevent abuse and diagnose problems.</p>
        <p><B>Usage statistics.</B> Aggregate counts, such as the number of aircraft handled across all players, which are not used to identify you.</p>
        <p><B>Bug reports.</B> If you send a report from the game, it includes your message and the last few minutes of your session so we can reproduce the problem. We don't ask for an account, and we don't store your IP address with the report.</p>
        <p><B>Emails.</B> If you write to us, we keep your message and address so we can reply.</p>
      </>,
    },
    {
      id: "use", title: "How we use it",
      body: <L items={["To run, secure and improve the game.", "To understand which features are used so we can prioritise fixes.", "To investigate bug reports and reply when you contact us.", "To meet legal obligations."]} />,
    },
    {
      id: "storage", title: "Local storage",
      body: <p>We use local storage only for things the game needs to work, such as remembering your settings. We don't use it to track you across other sites. You can clear it at any time in your browser settings, which resets your saved settings.</p>,
    },
    {
      id: "share", title: "Who we share it with",
      body: <>
        <p>We use a small number of service providers for hosting, content delivery and performance monitoring. They process data on our behalf and only to provide those services.</p>
        <p>We may disclose information if the law requires it, or to protect the safety and security of our players and service.</p>
      </>,
    },
    {
      id: "keep", title: "How long we keep it",
      body: <p>Server and security logs are kept for a limited period, then deleted or anonymised. Bug reports and emails are kept as long as needed to resolve them. Data on your device stays there until you clear it.</p>,
    },
    {
      id: "rights", title: "Your choices and rights",
      body: <>
        <p>You can play without sharing personal information, clear your stored data whenever you like, and ask us what personal data we hold about you or to correct or delete it. Depending on where you live, you may have additional rights under local data protection law.</p>
        <p>To make a request, email <Mail />. We'll respond as soon as we reasonably can.</p>
      </>,
    },
    {
      id: "children", title: "Children",
      body: <p>{NAME} is meant for a general audience and we don't knowingly collect personal data from children. If you believe a child has sent us personal information, contact us and we'll remove it.</p>,
    },
    { id: "changes", title: "Changes to this policy", body: <p>If we make material changes, we'll update the date at the top of this page and, where appropriate, tell you in the game.</p> },
    { id: "contact", title: "Contact", body: <p>Questions about privacy? Email <Mail />.</p> },
  ],
};

const terms: DocProps = {
  title: "Terms of use",
  meta: `Last updated ${UPDATED}`,
  intro: `By playing ${NAME} you agree to these terms. They're short on purpose.`,
  sections: [
    { id: "game", title: "It's a game", body: <p>{NAME} is for entertainment only. It is <B>not</B> for real-world navigation, flight planning, or operational or certified air traffic control training. Traffic, weather and events are simulated.</p> },
    { id: "play", title: "Fair play", body: <L items={["Don't use bots, scripts or exploits to gain an advantage or disrupt other players.", "Don't attempt to overload, probe or break the service.", "Don't copy or resell the game or its content."]} /> },
    { id: "ip", title: "Ownership", body: <p>The game, its design, code and branding belong to us. Third-party data and map content remain the property of their respective owners.</p> },
    { id: "avail", title: "Availability", body: <p>We work hard to keep {NAME} running, but it's provided "as is" and may change, pause or be unavailable at times. To the extent the law allows, we aren't liable for losses arising from use of the game.</p> },
    { id: "changes", title: "Changes and law", body: <p>We may update these terms and will change the date above when we do. Continued use means you accept the update. These terms are governed by the laws of {GOVERNING_LAW}.</p> },
    { id: "contact", title: "Contact", body: <p>Questions? Email <Mail />.</p> },
  ],
};

const about: DocProps = {
  title: `About ${NAME}`,
  intro: `${NAME} is a browser-based air traffic control simulator for Indian airports. You run tower and ground at Mumbai (BOM), and more airports are coming.`,
  sections: [
    { id: "what", title: "What you do", body: <p>Push aircraft back, taxi them to the runway, clear them to take off, bring arrivals in and get them to the gate. All while keeping the runways clear and every flight moving.</p> },
    { id: "mumbai", title: "Why Mumbai first", body: <p>Mumbai is one of India's busiest airports, and its two crossing runways (09/27 and 14/32) make the junction a real test of your timing.</p> },
    { id: "next", title: "What's next", body: <p>More Indian airports are on the way. Tell us which one you want next at <Mail />.</p> },
    { id: "note", title: "Good to know", body: <p>{NAME} is for entertainment only. It is not for real-world navigation or training.</p> },
  ],
};

const contact: DocProps = {
  title: "Contact",
  intro: <>Suggestions and questions are always welcome: <Mail />. A real person reads every message.</>,
  sections: [
    { id: "bugs", title: "Something broke?", body: <><p>The quickest way is <B>Report bug</B> inside the game. It attaches the last few minutes of your session automatically. You can also email us, and it helps to include:</p><L items={["What you were doing and what you expected.", "The airport you were playing.", "Your device and browser.", "A screenshot, if you can."]} /></> },
    { id: "ideas", title: "Ideas and feedback", body: <p>New airports, commands, anything that would make the game better. We read it all. We can't reply to everything, but it shapes what we build next.</p> },
    { id: "press", title: "Press and partnerships", body: <p>For press, education or partnership enquiries, write to <Mail /> with a short note on what you have in mind.</p> },
    { id: "response", title: "Response time", body: <p>We aim to reply within a few working days. Launch weeks are busy, so thanks for your patience.</p> },
  ],
};

const support: DocProps = {
  title: `Support ${BRAND.a}`,
  intro: `${NAME} is free to play. Support keeps the servers running and funds new airports.`,
  sections: [
    { id: "share", title: "Spread the word", body: <p>Send the game to a friend who loves planes, or share your best session. It's the biggest help a small project can get.</p> },
    { id: "report", title: "Report what's broken", body: <p>Every bug report makes the game better for everyone. Use <B>Report bug</B> in the game, or see Contact.</p> },
    {
      id: "fund", title: "Chip in",
      body: <>
        <p>Contributions go towards hosting, new airports and new features.</p>
        {SUPPORT_URL && <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="inline-block bg-mint px-6 py-3 text-xs font-bold tracking-[0.25em] text-[#03110c] hover:bg-[#72e5bf]">SUPPORT US</a>}
      </>,
    },
  ],
};

export const DOCS = { privacy, terms, about, contact, support } as const;