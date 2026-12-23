import { createFileRoute } from "@tanstack/react-router";
import { DataTable } from "@/components/table/DataTable";
import { useSearch } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  GearIcon,
  PersonIcon,
  ClockIcon,
  FileTextIcon,
  Cross2Icon,
} from "@radix-ui/react-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogDescription,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AlertCircle, Download, Eye, Loader2, Plus, PlusCircle, RefreshCw, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { ArrowUpDown, MoreHorizontal } from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  useCreateEngineerReportCheck,
  useGetEngineerReportCheck,
  useCreateEngineerReportFile,
  useGetEngineerReportFile,
  useDeleteEngineerReportFile,
  useDownloadEngineerReportFile,
  useDeleteEngineerReportCheck,
} from "@/hook/engineer/engineer";
import { z } from "zod";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { EngineerReportFileCreateSchema } from "@/validators/engineer";

import { ExtendedColumnDef} from "@/types/table";
import { useGetDashboardStats } from "@/hook/pump/pump";

type ReportFileRow = {
  report_id: string;
  report_detail?: string | null;
  remark?: string | null;
  created_at?: string | null;
  created_by?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
  revision?: number;
  file_size?: number | null;
  check_updated_at?: string | null;
};

/** dd/mm/yyyy HH:mm (local time). */
const fmtDateTime = (v?: string | null) => {
  if (!v) return "-";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "-";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fmtSize = (b?: number | null) =>
  b == null ? "-" : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;

const ReportFileList = ({
  reports,
  title,
  onClose,
  onNewFile,
}: {
  reports: ReportFileRow[];
  /** Which report check the files belong to, e.g. "Maintenance 1 · QT-001". */
  title?: string;
  onClose: () => void;
  onNewFile: () => void;
}) => {
  const deleteFileMutation = useDeleteEngineerReportFile();
  const downloadFileMutation = useDownloadEngineerReportFile();
  // Newest first. Older backends don't send `revision`: count from the oldest.
  const files = reports.map((r, i) => ({ ...r, revision: r.revision ?? reports.length - 1 - i }));
  const latest = files[0];
  // The check is saved (Operating / Vibration / Visual / Result) after the
  // newest file was made → that file no longer matches what's on screen.
  // 5 s slack so the save that created the file itself never counts.
  const outdated =
    !!latest?.check_updated_at &&
    !!latest.created_at &&
    new Date(latest.check_updated_at).getTime() - new Date(latest.created_at).getTime() > 5000;
  const nextRev = latest ? latest.revision + 1 : 0;

  // The fetched, already-saved PDF as a blob: URL, shown inline (Preview).
  const [preview, setPreview] = useState<{ url: string; filename: string; rev: number } | null>(null);
  // Several rows can be clicked before the first request resolves: only the
  // row clicked last may open its preview / download.
  const [busy, setBusy] = useState<{ id: string; mode: "preview" | "download" } | null>(null);
  const latestRequestedId = useRef<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<(ReportFileRow & { revision: number }) | null>(null);

  useEffect(() => {
    return () => {
      if (preview) window.URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const saveBlob = (url: string, filename: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const openFile = (file: ReportFileRow & { revision: number }, mode: "preview" | "download") => {
    latestRequestedId.current = file.report_id;
    setBusy({ id: file.report_id, mode });
    downloadFileMutation.mutate(file.report_id, {
      onSuccess: ({ blob, filename }) => {
        if (latestRequestedId.current !== file.report_id) return;
        const url = window.URL.createObjectURL(blob);
        if (mode === "preview") setPreview({ url, filename, rev: file.revision });
        else {
          saveBlob(url, filename);
          setTimeout(() => window.URL.revokeObjectURL(url), 1000);
        }
      },
      onSettled: () => {
        if (latestRequestedId.current === file.report_id) setBusy(null);
      },
    });
  };

  const handleClosePreview = () => {
    if (preview) window.URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  if (preview) {
    return (
      <div className="flex flex-col gap-2">
        <DialogHeader className="flex flex-row justify-between items-center">
          <DialogTitle>Rev. {preview.rev} · Preview</DialogTitle>
          <Button variant="ghost" size="sm" onClick={handleClosePreview}>
            Back to files
          </Button>
        </DialogHeader>
        <iframe src={preview.url} title="Report preview" className="w-full h-[70vh] border rounded" />
        <Button onClick={() => saveBlob(preview.url, preview.filename)} className="w-full gap-2">
          <Download className="h-4 w-4" />
          Download
        </Button>
      </div>
    );
  }

  return (
    <>
      <DialogHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="flex flex-col gap-1">
          <DialogTitle>Report files</DialogTitle>
          <DialogDescription>
            {[title, `${files.length} ${files.length === 1 ? "file" : "files"}`].filter(Boolean).join(" · ")}
          </DialogDescription>
        </div>
        <DialogClose onClick={onClose} className="rounded-sm p-1 opacity-70 hover:opacity-100" aria-label="Close">
          <X className="h-5 w-5" />
        </DialogClose>
      </DialogHeader>

      {outdated && latest && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200">
          <AlertCircle className="h-5 w-5 flex-none" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Report data edited after Rev. {latest.revision}</div>
            <div className="text-[13px]">
              Saved {fmtDateTime(latest.check_updated_at)} · the latest file doesn’t include it yet
            </div>
          </div>
          <Button size="sm" className="gap-2" onClick={onNewFile}>
            <RefreshCw className="h-4 w-4" />
            Generate Rev. {nextRev}
          </Button>
        </div>
      )}

      {files.length > 0 ? (
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-[110px]">Rev.</TableHead>
                <TableHead>Detail</TableHead>
                <TableHead className="w-[190px]">Created</TableHead>
                <TableHead className="w-[80px]">Size</TableHead>
                <TableHead className="w-[132px]"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {files.map((file, i) => {
                const isLatest = i === 0;
                const loading = busy?.id === file.report_id;
                return (
                  <TableRow key={file.report_id} className={isLatest ? "" : "text-muted-foreground"}>
                    <TableCell className="whitespace-nowrap font-bold">
                      Rev. {file.revision}
                      {isLatest && (
                        <span className="ml-1.5 inline-flex h-5 items-center rounded-full bg-green-100 px-2 text-[11px] font-bold text-green-800 dark:bg-green-950 dark:text-green-300">
                          Latest
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className={isLatest ? "text-foreground" : ""}>{file.report_detail || "-"}</div>
                      {file.remark && <div className="text-xs text-muted-foreground">{file.remark}</div>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="text-[13px]">{fmtDateTime(file.created_at || file.updated_at)}</div>
                      <div className="text-xs text-muted-foreground">{file.created_by || file.updated_by || "-"}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[13px] text-muted-foreground">{fmtSize(file.file_size)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1.5">
                        <Button variant="outline" size="icon" className="h-8 w-8" title="Preview" aria-label={`Preview Rev. ${file.revision}`}
                          disabled={loading} onClick={() => openFile(file, "preview")}>
                          {loading && busy?.mode === "preview" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                        </Button>
                        <Button variant="outline" size="icon" className="h-8 w-8" title="Download" aria-label={`Download Rev. ${file.revision}`}
                          disabled={loading} onClick={() => openFile(file, "download")}>
                          {loading && busy?.mode === "download" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-8 w-8" aria-label={`More actions for Rev. ${file.revision}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openFile(file, "download")}>
                              <Download className="mr-2 h-4 w-4" />
                              Download
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => setConfirmDelete(file)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete file…
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          No files yet for this report.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
        <span>Files can’t be edited after they’re made · Rev. matches “ฉบับแก้ไข” on the PDF</span>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onNewFile}>
          <Plus className="h-4 w-4" />
          {files.length ? "New file" : `Generate Rev. 0`}
        </Button>
      </div>

      <AlertDialog open={confirmDelete !== null} onOpenChange={(open) => !open && setConfirmDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Rev. {confirmDelete?.revision}?</AlertDialogTitle>
            <AlertDialogDescription>
              The PDF file “{confirmDelete?.report_detail || "-"}” from {fmtDateTime(confirmDelete?.created_at)} will be
              removed. The report data and the other files stay. This can’t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                if (confirmDelete) deleteFileMutation.mutate(confirmDelete.report_id);
                setConfirmDelete(null);
              }}
            >
              Delete file
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const ReportCreate = ({
  form,
  id,
  email,
  onClose,
}: {
  form: any;
  id: string;
  email: string;
  onClose: () => void;
}) => {
  const createFileMutation = useCreateEngineerReportFile();
  // Holds the just-generated PDF as a blob: URL so it can be shown inline
  // first — the file is only actually saved to disk once the user clicks
  // Download, instead of forcing a download the instant it's generated.
  const [preview, setPreview] = useState<{ url: string; filename: string } | null>(null);

  useEffect(() => {
    return () => {
      if (preview) window.URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  const handleCreateReportFile = (
    values: z.infer<typeof EngineerReportFileCreateSchema>,
  ) => {
    const data = {
      report_detail: values.report_detail || "",
      remark: values.remark || "",
    };
    createFileMutation.mutate(
      {
        id,
        email,
        data,
      },
      {
        onSuccess: ({ blob, filename }) => {
          setPreview({ url: window.URL.createObjectURL(blob), filename });
        },
        onError: (error) => {
          console.error("Create failed:", error);
        },
      },
    );
  };

  const handleDownload = () => {
    if (!preview) return;
    const link = document.createElement("a");
    link.href = preview.url;
    link.setAttribute("download", preview.filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleCloseAll = () => {
    if (preview) window.URL.revokeObjectURL(preview.url);
    setPreview(null);
    form.reset();
    onClose();
  };

  if (preview) {
    return (
      <div className="flex flex-col gap-2">
        <DialogHeader className="flex flex-row justify-between items-center">
          <DialogTitle>Report Preview</DialogTitle>
          <DialogClose onClick={handleCloseAll} className="hover:text-red-500">
            Close
          </DialogClose>
        </DialogHeader>
        <iframe
          src={preview.url}
          title="Report preview"
          className="w-full h-[70vh] border rounded"
        />
        <Button onClick={handleDownload} className="w-full">
          Download
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <DialogHeader className="flex flex-row justify-between">
        <div className="flex flex-col gap-2">
          <DialogTitle>Report File Create</DialogTitle>
          <DialogDescription>
            Please add detail and remark for this report file.
          </DialogDescription>
        </div>

        <DialogClose onClick={onClose} className="hover:text-red-500">
          Close
        </DialogClose>
      </DialogHeader>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleCreateReportFile)}
          className="space-y-4"
        >
          <FormField
            control={form.control}
            name="report_detail"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Detail</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="remark"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Remark</FormLabel>
                <FormControl>
                  <Input {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <Button type="submit" className="w-full" disabled={createFileMutation.isPending}>
            {createFileMutation.isPending ? "Generating..." : "Generate new report file"}
          </Button>
        </form>
      </Form>
    </div>
  );
};

function TotalReport() {
  const localstorage = window.localStorage.getItem("user");
  const userData = localstorage !== null ? JSON.parse(localstorage) : null;
  const createMutation = useCreateEngineerReportCheck();
  const deleteReportCheckMutation = useDeleteEngineerReportCheck();
  const { id, start } = useSearch({ from: "/_auth/analytic/report" });
  const { data: dashboardStats } = useGetDashboardStats();
  const [openFileAction, setOpenFileAction] = useState(false);
  const [reportFileID, setReportFileID] = useState<string | null>(null);
  // Shown in the Report files title: which check the files belong to.
  const [reportFileTitle, setReportFileTitle] = useState("");
  const [deleteCheckId, setDeleteCheckId] = useState<string | null>(null);
  const [isCreateReportFile, setIsCreateReportFile] = useState(false);
  const { data: reportFileData } = useGetEngineerReportFile(reportFileID);
  const [reportDetail, setReportDetail] = useState<any>({
    doc_customer: "",
    doc_no: "",
    doc_number_engineer: "",
    status: "",
    created_at: "",
    created_by: "",
    updated_at: "",
    updated_by: "",
  });

  const { data: reportCheckData } = useGetEngineerReportCheck(id);
  // ?start=true (e.g. "Start maintenance" on Pump Detail) opens the panel straight away.
  const [startOpen, setStartOpen] = useState(!!start);

  /* const handleOpenReport = (id: string) => {
    setReportID(id);
  }; */

  const handleConfirmDeleteReportCheck = () => {
    if (deleteCheckId) {
      deleteReportCheckMutation.mutate(deleteCheckId);
      setDeleteCheckId(null);
    }
  };

  const handleCreateReportCheck = (e: any) => {
    e.preventDefault();
    const newReport = {
      ...reportDetail,
      pump_id: id,
      status: "New",
      created_at: new Date().toISOString(),
      created_by: userData?.user.user_email,
      updated_at: new Date().toISOString(),
      updated_by: userData?.user.user_email,
    };
    setReportDetail(newReport);
    createMutation.mutate(newReport);
    /* console.log(reportDetail); */
  };

  const reportFileCreateForm = useForm<
    z.infer<typeof EngineerReportFileCreateSchema>
  >({
    resolver: zodResolver(EngineerReportFileCreateSchema),
  });

  /* useEffect(() => {
    if (reportData) {
      const reportDataOut = {
        ...reportData,
        user_data: userData.user.user_email,
      };
      createNewEngineerReport.mutate(reportDataOut);
    }
  }, [reportData]); */

  const columns: ExtendedColumnDef<any>[] = [
    {
      id: "action",
      enableHiding: false,
      label: "Action",
      header: "Action",
      cell: ({ row }) => {
        const company = row.original;
        return (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-8 w-8 p-0">
                <span className="sr-only">Open menu</span>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>Actions</DropdownMenuLabel>
              <Link to={`/analytic/report_edit?id=${company.check_id}`}>
                <DropdownMenuItem>Check</DropdownMenuItem>
              </Link>
              {company.status !== "New" && (
                <>
                  <DropdownMenuItem
                    onClick={() => {
                      setReportFileID(company.check_id);
                      setOpenFileAction(true);
                      setIsCreateReportFile(true);
                    }}
                  >
                    Create Report
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      setReportFileID(company.check_id);
                      setReportFileTitle([company.doc_customer, company.doc_no].filter(Boolean).join(" · "));
                      setIsCreateReportFile(false);
                      setOpenFileAction(true);
                    }}
                  >
                    Report files
                  </DropdownMenuItem>
                </>
              )}
              <DropdownMenuItem
                className="text-red-500 focus:text-red-500"
                onClick={() => setDeleteCheckId(company.check_id)}
              >
                Delete Report
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
    {
      accessorKey: "status",
      label: "Engineer Document Number",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Status
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      cell: ({ row }) => <div>{row.getValue("status")}</div>,
    },
    {
      accessorKey: "doc_customer",
      label: "Document Customer",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Document Customer
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div>{row.getValue("doc_customer")}</div>
      ),
    },
    {
      accessorKey: "doc_no",
      label: "Document Number",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Document Number
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      cell: ({ row }) => <div>{row.getValue("doc_no")}</div>,
    },
    {
      accessorKey: "doc_number_engineer",
      label: "Engineer Document Number",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Engineer Document Number
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      cell: ({ row }) => (
        <div>{row.getValue("doc_number_engineer")}</div>
      ),
    },
    {
      accessorKey: "created_at",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Created at
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      label: "Created at",
      cell: ({ row }) => {
        const date = new Date(row.getValue("created_at"));
        const dateFormatted = date.toLocaleDateString("en-US", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        return <div>{dateFormatted}</div>;
      },
    },
    {
      accessorKey: "created_by",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Created by
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      label: "Created by",
      cell: ({ row }) => (
        <div>{row.getValue("created_by")}</div>
      ),
    },
    {
      accessorKey: "updated_at",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Updated at
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      label: "Updated at",
      cell: ({ row }) => {
        const date = new Date(row.getValue("updated_at"));
        const dateFormatted = date.toLocaleDateString("en-US", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        });
        return <div>{dateFormatted}</div>;
      },
    },
    {
      accessorKey: "updated_by",
      header: ({ column }) => {
        return (
          <Button
            variant="ghost"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          >
            Updated by
            <ArrowUpDown className="pl-2" />
          </Button>
        );
      },
      label: "Updated by",
      cell: ({ row }) => (
        <div>{row.getValue("updated_by")}</div>
      ),
    },
  ];

  const handleClose = () => {
    setOpenFileAction(false);
    setReportFileID("");
    reportFileCreateForm.reset();
  };

  useEffect(() => {
    console.log(reportFileData);
  }, [reportFileData]);

  return (
    <div className="w-full space-y-4 p-0 md:p-8 md:pt-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">Total Report</h2>
        <div className="flex items-center space-x-2">
          {/* <Link to="/analytic/report_edit" search={{ id: id }}>
            <Button>Create Report</Button>
          </Link> */}
          <Sheet
            open={startOpen}
            onOpenChange={(o) => {
              setStartOpen(o);
              if (o) setReportDetail((r: any) => ({ ...r, doc_customer: "", doc_no: "", doc_number_engineer: "" }));
            }}
          >
            <SheetTrigger asChild>
              <Button className="gap-2">
                <PlusCircle className="h-4 w-4" />
                Maintenance Start
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-full flex-col gap-0 bg-card p-0 text-foreground sm:max-w-[440px]">
              <SheetHeader className="flex-row items-start gap-3 space-y-0 px-5 pb-3 pt-5 text-left">
                <div className="min-w-0 flex-1">
                  <SheetTitle className="text-lg">Start a maintenance report</SheetTitle>
                  <SheetDescription className="mt-0.5 text-[13px]">
                    Add the document numbers, then fill in the report itself.
                  </SheetDescription>
                </div>
                <SheetClose asChild>
                  <Button type="button" variant="outline" size="icon" aria-label="Close" className="h-9 w-9 shrink-0">
                    <X className="h-4 w-4" />
                  </Button>
                </SheetClose>
              </SheetHeader>
              <form
                className="flex flex-1 flex-col"
                onSubmit={(events) => {
                  handleCreateReportCheck(events);
                  setStartOpen(false);
                }}
              >
                <div className="flex-1 space-y-[18px] overflow-y-auto px-5 py-3">
                  {[
                    { key: "doc_customer", label: "Customer document", hint: "e.g. the customer PO" },
                    { key: "doc_no", label: "Document no.", hint: "" },
                    { key: "doc_number_engineer", label: "Engineer document no.", hint: "" },
                  ].map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <Label htmlFor={f.key} className="flex items-center gap-1 text-[13px] font-medium text-foreground">
                        {f.label} <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                      </Label>
                      <Input
                        id={f.key}
                        value={reportDetail[f.key] ?? ""}
                        placeholder={f.hint}
                        className="h-10 rounded-lg border-border/70 bg-card xl:h-9"
                        onChange={(e) => setReportDetail({ ...reportDetail, [f.key]: e.target.value })}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-3">
                  <SheetClose asChild>
                    <Button type="button" variant="outline">
                      Cancel
                    </Button>
                  </SheetClose>
                  <Button type="submit" className="gap-1.5" disabled={createMutation.isPending}>
                    <PlusCircle className="h-4 w-4" />
                    Create report
                  </Button>
                </div>
              </form>
            </SheetContent>
          </Sheet>
        </div>
      </div>
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Pumps</CardTitle>
            <GearIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.active_pumps ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Good condition / Acceptable for long term use
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Customer Count
            </CardTitle>
            <PersonIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.customer_count ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Customer role users
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Requiring Maintenance
            </CardTitle>
            <ClockIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.requiring_maintenance ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Vibration causes damage
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pumps Needing Recheck
            </CardTitle>
            <FileTextIcon />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {dashboardStats?.needing_recheck ?? "-"}
            </div>
            <p className="text-xs text-muted-foreground">
              Acceptable for short term operation / New add
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-4 max-w-full w-full">
        <Card className="w-full flex flex-col gap-4 p-4 overflow-x-hidden">
          {reportCheckData ? (
            <DataTable
              data={reportCheckData}
              columns={columns}
              search={["status", "doc_customer"]}
              visible=""
            />
          ) : (
            <div>Error</div>
          )}
        </Card>
        <Dialog open={openFileAction} onOpenChange={setOpenFileAction}>
          <DialogContent
            className="p-6 max-w-4xl max-h-[85vh] flex flex-col overflow-hidden"
            onPointerDownOutside={(e) => {
              e.preventDefault();
            }}
            onEscapeKeyDown={(e) => {
              e.preventDefault();
            }}
          >
            {/* Your report list or logic goes here */}
            {isCreateReportFile === false && reportFileData ? (
              <ReportFileList
                reports={reportFileData}
                title={reportFileTitle}
                onClose={handleClose}
                onNewFile={() => setIsCreateReportFile(true)}
              />
            ) : (
              <ReportCreate
                form={reportFileCreateForm}
                id={reportFileID as string}
                email={userData?.user.user_email as string}
                onClose={handleClose}
              />
            )}
          </DialogContent>
        </Dialog>
        <Dialog
          open={deleteCheckId !== null}
          onOpenChange={(open) => !open && setDeleteCheckId(null)}
        >
          <DialogContent className="p-6 max-w-md">
            <DialogClose
              onClick={() => setDeleteCheckId(null)}
              className="absolute right-4 top-4 rounded-sm opacity-70 transition-opacity hover:opacity-100 hover:text-red-500 focus:outline-none"
            >
              <Cross2Icon className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DialogClose>
            <DialogHeader>
              <DialogTitle>Delete this report check?</DialogTitle>
              <DialogDescription>
                This permanently deletes this maintenance check along with
                all its Cal, Vibration, Visual and Result data, and every
                generated report file created from it. This cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <Button
              className="bg-red-500 hover:bg-red-600 w-full"
              onClick={handleConfirmDeleteReportCheck}
            >
              Delete
            </Button>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_auth/analytic/report")({
  component: TotalReport,
  validateSearch: (search: { id: string; start?: boolean }): { id: string | null; start?: boolean } => {
    return { id: search.id || null, ...(search.start ? { start: true } : {}) };
  },
});
