import "quill/dist/quill.snow.css";
import Quill from "quill";
import type Delta from "quill-delta";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";

type ToolbarOption = string | string[] | Record<string, unknown>;

interface EditorProps {
  defaultValue?: Delta;
  onTextChange?: (...args: unknown[]) => void;
  onSelectionChange?: (...args: unknown[]) => void;
  toolbarOptions?: ToolbarOption[];
  wrapperClass?: string;
  placeholder?: string;
  value?: string;
}

// Editor is an uncontrolled React component
const Editor = forwardRef<Quill, EditorProps>(
  (
    {
      defaultValue,
      onTextChange,
      onSelectionChange,
      toolbarOptions,
      wrapperClass,
      placeholder = "Type Your Message....",
      value,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const quillRef = useRef<Quill | null>(null);
    const defaultValueRef = useRef(defaultValue);
    const onTextChangeRef = useRef(onTextChange);
    const onSelectionChangeRef = useRef(onSelectionChange);

    // The Quill instance only exists after the mount effect; expose it through
    // the forwarded ref without pretending a ref object can hold null here.
    useImperativeHandle(ref, () => quillRef.current as Quill, []);

    useLayoutEffect(() => {
      onTextChangeRef.current = onTextChange;
      onSelectionChangeRef.current = onSelectionChange;
    });

    useEffect(() => {
      const container = containerRef.current;
      if (!container) return undefined;
      const editorContainer = container.appendChild(
        container.ownerDocument.createElement("div")
      );
      const quill = new Quill(editorContainer, {
        theme: "snow",
        modules: {
          toolbar: toolbarOptions,
        },
        placeholder,
      });

      quillRef.current = quill;

      if (defaultValueRef.current) {
        quill.setContents(defaultValueRef.current);
      }

      quill.on(Quill.events.TEXT_CHANGE, (...args) => {
        onTextChangeRef.current?.(...args);
      });

      quill.on(Quill.events.SELECTION_CHANGE, (...args) => {
        onSelectionChangeRef.current?.(...args);
      });

      return () => {
        quillRef.current = null;
        container.innerHTML = "";
      };
    }, [toolbarOptions, placeholder]);

    useEffect(() => {
      const quill = quillRef.current;
      if (!quill || value === undefined) return;
      const next = value || "";
      if (!next && !quill.getText().trim()) return;
      if (quill.root.innerHTML !== next) {
        quill.clipboard.dangerouslyPasteHTML(next, "silent");
      }
    }, [value]);

    return <div className={wrapperClass} ref={containerRef}></div>;
  }
);

Editor.displayName = "Editor";

export default Editor;
