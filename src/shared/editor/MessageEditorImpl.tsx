import { useMemo, useRef } from "react";
import Editor from "./Editor";
import Quill from "quill";
import type Delta from "quill-delta";

export interface MessageEditorProps {
  onTextChange?: (html: string) => void;
  placeholder?: string;
  value?: string;
}

const DeltaImpl = Quill.import("delta") as typeof Delta;
const TOOLBAR_OPTIONS = [["bold", "italic", "underline"], ["image"]];

const MessageEditorImpl = ({ onTextChange, placeholder, value }: MessageEditorProps) => {
  const defaultValue = useMemo(() => new DeltaImpl(), []);
  const quillRef = useRef<Quill | null>(null);

  const handleTextChange = (..._args: unknown[]) => {
    if (onTextChange && quillRef.current) {
      const html = quillRef.current.root.innerHTML;
      onTextChange(html);
    }
  };

  return (
    <div>
      <Editor
        ref={quillRef}
        defaultValue={defaultValue}
        onTextChange={handleTextChange}
        toolbarOptions={TOOLBAR_OPTIONS}
        wrapperClass="quill-wrapper"
        placeholder={placeholder}
        value={value}
      />
    </div>
  );
};

export default MessageEditorImpl;
