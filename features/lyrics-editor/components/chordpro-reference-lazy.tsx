import dynamic from "next/dynamic"
import { ChordProReferenceUnavailable } from "./chordpro-reference-unavailable"

export const LazyChordProReference = dynamic(
  () =>
    import("./chordpro-reference")
      .then((m) => m.ChordProReference)
      // A failed download must not reach the page's error boundary and lose the editor
      .catch(() => ChordProReferenceUnavailable),
  { ssr: false }
)
