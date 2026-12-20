/** Create / edit a person. Also used from the credits picker in the title editor. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Dialog, Field, Input, Notice, Textarea, useToast } from "@/ui";
import { api, errMsg } from "@/lib/client";
import { changedFields } from "@/lib/rules";
import { ImageField } from "@/components/ImageField";

export const PEOPLE_MESSAGES = { PERSON_IN_USE: "This person is still credited on a title. Remove the credit first.", PERSON_NOT_FOUND: "This person no longer exists. Refresh the list." };

export function PersonDialog({ person, initialName = "", onClose, onSaved }) {
  const qc = useQueryClient(); const { toast } = useToast();
  const [name, setName] = useState(person?.name ?? initialName); const [photoUrl, setPhotoUrl] = useState(person?.photoUrl ?? ""); const [bio, setBio] = useState(person?.bio ?? "");
  const [err, setErr] = useState("");
  const save = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), photoUrl: photoUrl || null, bio: bio.trim() || null };
      if (person) return api.people.update(person.id, changedFields({ name: person.name, photoUrl: person.photoUrl ?? null, bio: person.bio ?? null }, body));
      return api.people.create(Object.fromEntries(Object.entries(body).filter(([, v]) => v !== null)));
    },
    onSuccess: (d) => { qc.invalidateQueries({ queryKey: ["people"] }); toast(person ? "Saved" : "Person added"); onSaved?.(d); onClose(); },
    onError: (e) => setErr(errMsg(e, PEOPLE_MESSAGES)),
  });
  const submit = (e) => { e.preventDefault(); e.stopPropagation(); setErr(""); if (!name.trim()) return setErr("Enter a name."); save.mutate(); };
  return (
    <Dialog open onClose={onClose} title={person ? `Edit ${person.name}` : "New person"}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} onClick={submit}>Save</Button></>}>
      <form onSubmit={submit} noValidate className="grid gap-4">
        {err && <Notice tone="bad">{err}</Notice>}
        <Field label="Name">{(p) => <Input {...p} autoFocus value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <ImageField label="Photo" kind="photo" value={photoUrl} onChange={setPhotoUrl} />
        <Field label="Bio (optional)">{(p) => <Textarea {...p} value={bio} onChange={(e) => setBio(e.target.value)} />}</Field>
      </form>
    </Dialog>
  );
}
