/** Client checks and the server's field errors (error.details.issues) shown on the same form fields. */
import { useState } from "react";
import { errMsg } from "@/lib/client";
import { splitIssues } from "@/lib/rules";

/**
 * fields: form field names; an issue path is matched by any of its parts ("storeProductIds.google" -> google).
 * codeFields: { ERROR_CODE: field } for errors that belong to one field but carry no issues.
 */
export function useFormErrors({ fields, messages, codeFields = {} }) {
  const [state, setState] = useState({ errors: {}, notice: "" });
  const clear = () => setState({ errors: {}, notice: "" });
  /** Returns true when there is nothing to fix. */
  const check = (errors) => {
    const ok = !Object.keys(errors).length;
    setState({ errors, notice: ok ? "" : "Check the marked fields." });
    return ok;
  };
  const fromServer = (e) => {
    const split = splitIssues(e.details, (path) => path.split(".").reverse().find((part) => fields.includes(part)) ?? null);
    const errors = split.fields;
    if (codeFields[e.code]) errors[codeFields[e.code]] = errMsg(e, messages);
    const rest = split.rest.join(" · ");
    setState({ errors, notice: Object.keys(errors).length ? rest || "Check the marked fields." : rest || errMsg(e, messages) });
  };
  return { ...state, clear, check, fromServer };
}
