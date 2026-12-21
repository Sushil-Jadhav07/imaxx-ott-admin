/** Fetches a file with the admin token and saves it; errors are shown as a toast. */
import { useMutation } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { Button, useToast } from "@/ui";
import { errMsg } from "@/lib/client";
import { saveFile } from "@/lib/download";

export function DownloadButton({ fetchFile, filename, messages, children, ...props }) {
  const { toast } = useToast();
  const run = useMutation({ mutationFn: fetchFile, onSuccess: (blob) => saveFile(blob, filename), onError: (e) => toast(errMsg(e, messages), "bad") });
  return <Button variant="secondary" loading={run.isPending} onClick={() => run.mutate()} {...props}><Download className="size-4" aria-hidden />{children}</Button>;
}
