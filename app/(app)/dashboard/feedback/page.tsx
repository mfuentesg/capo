import type { Metadata } from "next"
import { FeedbackClient } from "./feedback-client"

export const metadata: Metadata = { title: "Feedback" }

export default function FeedbackPage() {
  return <FeedbackClient />
}
