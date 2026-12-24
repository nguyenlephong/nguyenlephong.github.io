import type { z } from "zod";
import type {
  hubSchema,
  noteMetaSchema,
  noteSchema,
  notesIndexSchema,
  topicSchema
} from "./schema";

// Field notes live on the schemas, which are the only place a field is declared.
export type NoteMeta = z.infer<typeof noteMetaSchema>;
export type Note = z.infer<typeof noteSchema>;
export type TopicMeta = z.infer<typeof topicSchema>;
export type NoteHubMeta = z.infer<typeof hubSchema>;
export type NotesIndexFile = z.infer<typeof notesIndexSchema>;
