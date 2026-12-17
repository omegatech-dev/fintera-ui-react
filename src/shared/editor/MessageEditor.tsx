import { lazy, Suspense } from "react";
import type { MessageEditorProps } from "./MessageEditorImpl";

const MessageEditorImpl = lazy(() => import("./MessageEditorImpl"));

const MessageEditor = (props: MessageEditorProps) => (
  <Suspense
    fallback={
      <div>
        <div className="quill-wrapper min-h-[180px]" aria-hidden="true" />
      </div>
    }
  >
    <MessageEditorImpl {...props} />
  </Suspense>
);

export default MessageEditor;
