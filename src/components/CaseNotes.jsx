// Short case-study sections as an editorial two-column grid: heading and text,
// separated by a thin rule, without a frame around each one.
export default function CaseNotes({ sections }) {
  return (
    <div className="case-notes">
      {sections.map(([key, section]) => (
        <section className="case-note" key={key}>
          <h2>{section.title}</h2>
          <p>{section.body}</p>
        </section>
      ))}
    </div>
  );
}
