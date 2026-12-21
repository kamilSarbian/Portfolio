import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import DemoCaseStudyPage from "../components/DemoCaseStudyPage";
import NordicHearthCloseDemo from "../components/NordicHearthCloseDemo";
import TextList from "../components/TextList";
import { NORDIC_HEARTH_CLOSE_LINKS } from "../content/nordicHearthClose";
import { asArray } from "../utils/asArray";

function ExampleResult() {
  const { t } = useTranslation();

  return (
    <figure className="demo-example">
      <figcaption>
        <strong>{t("nordicHearthClose.example.title")}</strong>{" "}
        {t("nordicHearthClose.example.caption")}
      </figcaption>
      <div className="demo-example-images">
        <img
          src="/projects/nordic-hearth-close/day-closed.webp"
          alt={t("nordicHearthClose.example.closedAlt")}
          width="1100"
          height="1292"
          loading="lazy"
        />
        <img
          src="/projects/nordic-hearth-close/swagger.webp"
          alt={t("nordicHearthClose.example.swaggerAlt")}
          width="1100"
          height="900"
          loading="lazy"
        />
      </div>
    </figure>
  );
}

function Details() {
  const { t } = useTranslation();
  const steps = asArray(t("nordicHearthClose.architecture.steps", { returnObjects: true }));
  const decisions = asArray(t("nordicHearthClose.decisions.items", { returnObjects: true }));

  return (
    <>
      <section className="close-section" aria-labelledby="close-architecture">
        <h2 id="close-architecture">{t("nordicHearthClose.architecture.title")}</h2>
        <p>{t("nordicHearthClose.architecture.body")}</p>
        <div className="nova-flow" role="img" aria-label={steps.join(" → ")}>
          {steps.map((step, index) => (
            <div className="nova-flow-step" key={step}>
              <span className="nova-flow-node">{step}</span>
              {index < steps.length - 1 ? (
                <span className="nova-flow-arrow" aria-hidden="true">→</span>
              ) : null}
            </div>
          ))}
        </div>
        <p className="close-origin">
          <Trans
            i18nKey="nordicHearthClose.architecture.origin"
            components={{ projectLink: <Link className="inline-link" to="/projects/nordic-hearth" /> }}
          />
        </p>
      </section>

      <section className="close-section" aria-labelledby="close-decisions">
        <h2 id="close-decisions">{t("nordicHearthClose.decisions.title")}</h2>
        <ol className="close-decisions">
          {decisions.map((item) => (
            <li key={item.title}>
              <h3>{item.title}</h3>
              <p>{item.decision}</p>
              <p>
                <strong>{t("nordicHearthClose.decisions.whyLabel")}</strong> {item.why}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="close-section" aria-labelledby="close-notes">
        <h2 id="close-notes">{t("nordicHearthClose.notes.title")}</h2>
        {asArray(t("nordicHearthClose.notes.paragraphs", { returnObjects: true })).map((text) => (
          <p key={text}>{text}</p>
        ))}
        <p>
          <a
            className="inline-link"
            href={NORDIC_HEARTH_CLOSE_LINKS.actionsUrl}
            target="_blank"
            rel="noreferrer"
          >
            {t("nordicHearthClose.notes.ciLink")}
          </a>
        </p>
      </section>

      <section className="close-section" aria-labelledby="close-limits">
        <h2 id="close-limits">{t("nordicHearthClose.limits.title")}</h2>
        <TextList items={t("nordicHearthClose.limits.items", { returnObjects: true })} />
      </section>
    </>
  );
}

export default function ProjectNordicHearthClose() {
  return (
    <DemoCaseStudyPage
      caseId="nordicHearthClose"
      descriptionKey="nordicHearthClose.desc"
      introKey="nordicHearthClose.intro"
      after={<ExampleResult />}
      details={<Details />}
      repositoryUrl={NORDIC_HEARTH_CLOSE_LINKS.repositoryUrl}
      apiDocsUrl={NORDIC_HEARTH_CLOSE_LINKS.apiDocsUrl}
    >
      <NordicHearthCloseDemo />
    </DemoCaseStudyPage>
  );
}
