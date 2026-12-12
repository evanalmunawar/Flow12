import { Handle, Position } from "@xyflow/react";
import { KINDS, summary } from "./kinds";

export default function StepNode({ data, selected }) {
  const kind = KINDS[data.form.type];
  const text = summary(data.form);
  return (
    <div
      className={`step step-${kind.group} ${selected ? "is-selected" : ""} ${data.status ? `is-${data.status}` : ""}`}
    >
      {!data.isEntry && <Handle type="target" position={Position.Left} />}
      <div className="step-kind">{kind.title}</div>
      <div className="step-label">{data.label}</div>
      {text && <div className="step-sub">{text}</div>}

      {data.form.type === "Condition" ? (
        <>
          <Handle id="true" type="source" position={Position.Right} style={{ top: "34%" }} />
          <span className="branch branch-true">ya</span>
          <Handle id="false" type="source" position={Position.Right} style={{ top: "72%" }} />
          <span className="branch branch-false">tidak</span>
        </>
      ) : (
        <Handle id="out" type="source" position={Position.Right} />
      )}
    </div>
  );
}
