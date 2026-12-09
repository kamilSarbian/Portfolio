import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import ContactForm from "../components/ContactForm";
import { CONTACT_EMAIL, GITHUB_PROFILE_URL, LINKEDIN_URL } from "../content/links";
import { FEATURED_PROJECT_IDS, MORE_PROJECTS, getProject } from "../content/projects";
import { asArray } from "../utils/asArray";

const FACT_KEYS = ["focus", "workMode", "languages"];

function Hero() {
  const { t } = useTranslation();

  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-hero-copy">
        <h1 id="home-title" className="home-title">
          <span className="home-title-main">{t("home.hero.title")}</span>
          <span className="home-title-note">{t("home.hero.titleNote")}</span>
        </h1>
        <p className="home-lede">{t("home.hero.lede")}</p>
        <div className="home-actions">
          <Link className="btn primary btn-lg" to="/projects">{t("home.hero.ctaWork")}</Link>
          <a className="btn ghost btn-lg" href="#contact">{t("home.hero.ctaContact")}</a>
        </div>
        <ul className="home-facts">
          {FACT_KEYS.map((key) => (
            <li key={key}>{t(`home.hero.facts.${key}`)}</li>
          ))}
        </ul>
      </div>
      <img
        className="home-portrait"
        src="/portrait-420.webp"
        srcSet="/portrait-420.webp 420w, /portrait-840.webp 840w"
        sizes="(max-width: 760px) 70vw, 380px"
        width="420"
        height="525"
        alt={t("home.hero.photoAlt")}
        fetchPriority="high"
      />
    </section>
  );
}

function Story() {
  const { t } = useTranslation();
  const timeline = asArray(t("home.story.timeline", { returnObjects: true }));
  const paragraphs = asArray(t("home.story.paragraphs", { returnObjects: true }));

  return (
    <section className="home-band home-story" aria-labelledby="story-title">
      <div>
        <h2 id="story-title" className="home-heading">{t("home.story.title")}</h2>
        <ol className="home-timeline" aria-label={t("home.story.timelineLabel")}>
          {timeline.map((step) => (
            <li key={`${step.year}-${step.text}`}>
              <span>{step.year}</span>
              <span>{step.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="home-story-text">
        {paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
    </section>
  );
}

function FeaturedCard({ id }) {
  const { t } = useTranslation();
  const project = getProject(id);
  const stack = asArray(t(`projects.caseStudies.${id}.stack`, { returnObjects: true }));
  const title = t(`projects.caseStudies.${id}.title`);
  const isDemo = id === "auth";

  return (
    <article className="work-card">
      <Link to={project.path} className="work-card-media" tabIndex={-1} aria-hidden="true">
        <img src={project.image} alt="" width="800" height="500" loading="lazy" />
      </Link>
      <div className="work-card-body">
        <h3>
          <Link to={project.path}>{title}</Link>
        </h3>
        <p className="work-card-why">{t(`home.work.featured.${id}.why`)}</p>
        <p>{t(`home.work.featured.${id}.body`)}</p>
        <p className="work-card-stack">{stack.join(" · ")}</p>
        <div className="work-card-links">
          <Link to={project.path}>{isDemo ? t("home.work.links.tryIt") : t("home.work.links.caseStudy")}</Link>
          {project.liveUrl ? (
            <a href={project.liveUrl} target="_blank" rel="noreferrer">{t("home.work.links.liveDemo")} ↗</a>
          ) : null}
          {project.apiDocsUrl ? (
            <a href={project.apiDocsUrl} target="_blank" rel="noreferrer">{t("home.work.links.apiDocs")} ↗</a>
          ) : null}
          {project.githubUrl ? (
            <a href={project.githubUrl} target="_blank" rel="noreferrer">{t("home.work.links.code")} ↗</a>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Work() {
  const { t } = useTranslation();

  return (
    <section className="home-section" aria-labelledby="work-title">
      <div className="home-section-head">
        <h2 id="work-title" className="home-heading">{t("home.work.title")}</h2>
        <p>{t("home.work.intro")}</p>
      </div>
      <div className="work-grid">
        {FEATURED_PROJECT_IDS.map((id) => (
          <FeaturedCard key={id} id={id} />
        ))}
      </div>

      <h3 className="home-subheading">{t("home.work.moreTitle")}</h3>
      <ul className="more-list">
        {MORE_PROJECTS.map((item) => (
          <li key={item.id}>
            <Link to={item.path}>
              <strong>{t(`home.work.more.${item.id}.title`)}</strong>
              <span>{t(`home.work.more.${item.id}.body`)}</span>
              <em>{t(`home.work.actions.${item.action}`)} →</em>
            </Link>
          </li>
        ))}
      </ul>
      <Link className="btn ghost" to="/projects">{t("home.work.allProjects")}</Link>
    </section>
  );
}

function HowIWork() {
  const { t } = useTranslation();
  const items = asArray(t("home.how.items", { returnObjects: true }));

  return (
    <section className="home-band" aria-labelledby="how-title">
      <h2 id="how-title" className="home-heading">{t("home.how.title")}</h2>
      <div className="how-grid">
        {items.map((item) => (
          <div key={item.title}>
            <p className="how-figure">{item.figure}</p>
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </div>
        ))}
      </div>
      <p className="how-tools">
        <strong>{t("home.how.toolsLabel")}</strong> {t("home.how.tools")}
      </p>
    </section>
  );
}

function Contact() {
  const { t } = useTranslation();

  return (
    <section className="home-section home-contact" id="contact" aria-labelledby="contact-title" tabIndex={-1}>
      <div>
        <h2 id="contact-title" className="home-heading">{t("home.contact.title")}</h2>
        <p className="home-lede">{t("home.contact.lede")}</p>

        <h3 className="home-subheading">{t("home.contact.detailsTitle")}</h3>
        <dl className="contact-details">
          <div>
            <dt>{t("home.email")}</dt>
            <dd><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></dd>
          </div>
          <div>
            <dt>{t("home.linkedin")}</dt>
            <dd><a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer">linkedin.com/in/kamil-sarbian</a></dd>
          </div>
          <div>
            <dt>{t("home.github")}</dt>
            <dd><a href={GITHUB_PROFILE_URL} target="_blank" rel="noopener noreferrer">github.com/kamilSarbian</a></dd>
          </div>
          <div>
            <dt>{t("home.contact.workMode")}</dt>
            <dd>{t("home.contact.workModeValue")}</dd>
          </div>
          <div>
            <dt>{t("home.contact.languagesLabel")}</dt>
            <dd>{t("home.contact.languagesValue")}</dd>
          </div>
        </dl>
      </div>

      <div className="home-contact-form">
        <h3 className="home-subheading">{t("home.contact.formTitle")}</h3>
        <ContactForm />
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <div className="home">
      <Hero />
      <Story />
      <Work />
      <HowIWork />
      <Contact />
    </div>
  );
}
