import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

import { PROJECTS } from "../content/projects";
import { asArray } from "../utils/asArray";

const STATUS_KEYS = { hospitalityWordpress: "hospitalityWordpress.status" };

// The first row is visible on arrival: load it eagerly so the largest image
// (the first thumbnail) is not held back as a lazy image.
function ProjectCard({ project, index }) {
  const { t } = useTranslation();
  const base = `projects.caseStudies.${project.id}`;
  const stack = asArray(t(`${base}.stack`, { returnObjects: true })).slice(0, 5);
  const statusKey = STATUS_KEYS[project.id];

  return (
    <article className="project-card">
      <Link to={project.path} className="project-card-media" tabIndex={-1} aria-hidden="true">
        {project.image ? (
          <img
            src={project.image}
            alt=""
            width="800"
            height="500"
            loading={index < 2 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : undefined}
          />
        ) : (
          <span className="project-card-tile">{project.tile}</span>
        )}
      </Link>

      <div className="project-card-body">
        <p className="project-card-kicker">{t(`${base}.kicker`)}</p>
        <h2>
          <Link to={project.path}>{t(`${base}.title`)}</Link>
        </h2>
        {statusKey ? <p className="project-card-status">{t(statusKey)}</p> : null}
        <p>{t(`${base}.summary`)}</p>
        <p className="project-card-stack">{stack.join(" · ")}</p>

        <div className="project-card-links">
          <Link to={project.path}>{t("projects.viewProject")}</Link>
          {project.id === "jarvis" ? (
            <Link to={`${project.path}#architecture`}>{t("projects.viewArchitecture")}</Link>
          ) : null}
          {project.id === "living" ? (
            <Link to={`${project.path}#prototype`}>{t("projects.viewPrototype")}</Link>
          ) : null}
          {project.liveUrl ? (
            <a href={project.liveUrl} target="_blank" rel="noreferrer">{t("projects.liveDemo")} ↗</a>
          ) : null}
          {project.githubUrl ? (
            <a href={project.githubUrl} target="_blank" rel="noreferrer">{t("projects.github")} ↗</a>
          ) : null}
          {project.apiDocsUrl ? (
            <a href={project.apiDocsUrl} target="_blank" rel="noreferrer">{t("projects.apiDocs")} ↗</a>
          ) : null}
          {project.privateRepository ? (
            <span className="private-repository-badge">{t("projects.privateRepository")}</span>
          ) : null}
          {project.privateResearch ? (
            <span className="private-repository-badge">{t("projects.privateResearch")}</span>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export default function Projects() {
  const { t } = useTranslation();

  return (
    <div className="projects-page">
      <header className="projects-head">
        <h1 className="h1">{t("projects.title")}</h1>
        <p className="p">{t("projects.subtitle")}</p>
      </header>

      <div className="project-grid">
        {PROJECTS.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} />
        ))}
      </div>
    </div>
  );
}
