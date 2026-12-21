export default function JsonLd({ data }) {
  // JSON-LD must be emitted as raw script text. Escape HTML-significant
  // characters so untrusted product text cannot terminate or inject markup.
  const serialized = JSON.stringify(data).replace(/[<>&]/g, (character) => ({
    '<': '\\u003c',
    '>': '\\u003e',
    '&': '\\u0026',
  })[character]);

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serialized }}
    />
  );
}
