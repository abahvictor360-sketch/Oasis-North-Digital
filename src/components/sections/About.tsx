import { CheckCircle2 } from "lucide-react";
import type { AboutData } from "@/content/site";
import Section from "@/components/Section";
import Reveal from "@/components/Reveal";

const HIGHLIGHTS = [
  "6+ years building for the web",
  "Senior developer on every project, no hand-offs",
  "Fixed quotes in CAD, clear scope and visible progress",
  "Privacy-conscious, accessible and bilingual-ready builds",
  "Launch, handover and ongoing support",
];

export default function About({
  about: ABOUT,
}: {
  about: AboutData;
}) {
  return (
    <Section id="about" eyebrow={ABOUT.eyebrow} title={ABOUT.headline}>
      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <Reveal>
          <p className="text-lg leading-relaxed text-muted">{ABOUT.body}</p>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="rounded-2xl border border-border bg-bg-card p-6">
            <ul className="space-y-4">
              {HIGHLIGHTS.map((h) => (
                <li key={h} className="flex items-start gap-3 text-sm">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
