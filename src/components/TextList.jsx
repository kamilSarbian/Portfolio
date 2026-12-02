import { asArray } from "../utils/asArray";

export default function TextList({ items }) {
  const list = asArray(items);
  if (!list.length) return null;

  return (
    <ul>
      {list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
