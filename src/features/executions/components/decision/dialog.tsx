"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useEffect } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import z from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// ─── Types ────────────────────────────────────────────────────────────────────

export type DataType = "string" | "number" | "boolean";
export type CombineMode = "AND" | "OR";

const conditionSchema = z.object({
  id: z.string(),
  dataType: z.enum(["string", "number", "boolean"]),
  leftValue: z.string().min(1, "Left value is required"),
  operator: z.string().min(1, "Operator is required"),
  rightValue: z.string().optional(),
});

const formSchema = z.object({
  variableName: z
    .string()
    .min(1, "Variable name is required")
    .regex(/^[a-zA-Z_$][a-zA-Z0-9_$]*$/, {
      message:
        "Must start with a letter or underscore, only letters/numbers/underscores",
    }),
  combineMode: z.enum(["AND", "OR"]),
  conditions: z
    .array(conditionSchema)
    .min(1, "At least one condition required"),
});

export type DecisionFormValues = z.infer<typeof formSchema>;
export type Condition = z.infer<typeof conditionSchema>;

// ─── Operators ────────────────────────────────────────────────────────────────

const OPERATORS: Record<
  DataType,
  { value: string; label: string; hasRightValue: boolean }[]
> = {
  string: [
    { value: "equals", label: "equals", hasRightValue: true },
    { value: "not_equals", label: "not equals", hasRightValue: true },
    { value: "contains", label: "contains", hasRightValue: true },
    { value: "not_contains", label: "does not contain", hasRightValue: true },
    { value: "starts_with", label: "starts with", hasRightValue: true },
    { value: "ends_with", label: "ends with", hasRightValue: true },
    { value: "is_empty", label: "is empty", hasRightValue: false },
    { value: "is_not_empty", label: "is not empty", hasRightValue: false },
  ],
  number: [
    { value: "equals", label: "=", hasRightValue: true },
    { value: "not_equals", label: "≠", hasRightValue: true },
    { value: "greater_than", label: ">", hasRightValue: true },
    { value: "less_than", label: "<", hasRightValue: true },
    { value: "greater_than_or_equal", label: "≥", hasRightValue: true },
    { value: "less_than_or_equal", label: "≤", hasRightValue: true },
  ],
  boolean: [
    { value: "is_true", label: "is true", hasRightValue: false },
    { value: "is_false", label: "is false", hasRightValue: false },
  ],
};

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: DecisionFormValues) => void;
  defaultValues?: Partial<DecisionFormValues>;
}

const makeCondition = (): Condition => ({
  id: crypto.randomUUID(),
  dataType: "string",
  leftValue: "",
  operator: "equals",
  rightValue: "",
});

export const DecisionDialog = ({
  open,
  onOpenChange,
  onSubmit,
  defaultValues = {},
}: Props) => {
  const form = useForm<DecisionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      variableName: defaultValues.variableName || "decisionResult",
      combineMode: defaultValues.combineMode || "AND",
      conditions: defaultValues.conditions?.length
        ? defaultValues.conditions
        : [makeCondition()],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "conditions",
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      variableName: defaultValues.variableName || "decisionResult",
      combineMode: defaultValues.combineMode || "AND",
      conditions: defaultValues.conditions?.length
        ? defaultValues.conditions
        : [makeCondition()],
    });
  }, [open, defaultValues, form]);

  const handleSubmit = (values: DecisionFormValues) => {
    onSubmit(values);
    onOpenChange(false);
  };

  const watchedConditions = form.watch("conditions");
  const combineMode = form.watch("combineMode");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Decision / IF Node</DialogTitle>
          <DialogDescription>
            Routes the workflow to a <strong>true</strong> (right) or{" "}
            <strong>false</strong> (bottom) branch based on conditions.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="space-y-6 mt-2"
          >
            {/* Variable name */}
            <FormField
              control={form.control}
              name="variableName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Variable Name</FormLabel>
                  <FormControl>
                    <Input placeholder="decisionResult" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    Stores the boolean result:{" "}
                    <code className="bg-muted px-1 rounded">
                      {`{{${field.value || "decisionResult"}}}`}
                    </code>
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Conditions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <FormLabel>Conditions</FormLabel>
                {fields.length > 1 && (
                  <FormField
                    control={form.control}
                    name="combineMode"
                    render={({ field }) => (
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger className="w-20 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AND">AND</SelectItem>
                          <SelectItem value="OR">OR</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  />
                )}
              </div>

              {fields.map((field, index) => {
                const dataType = (watchedConditions[index]?.dataType ??
                  "string") as DataType;
                const operators = OPERATORS[dataType];
                const selectedOperator = watchedConditions[index]?.operator;
                const hasRightValue =
                  operators.find((o) => o.value === selectedOperator)
                    ?.hasRightValue ?? true;

                return (
                  <div key={field.id} className="space-y-1">
                    {index > 0 && (
                      <div className="flex items-center gap-2 py-1">
                        <div className="flex-1 h-px bg-border" />
                        <span className="text-xs font-medium text-muted-foreground px-2 py-0.5 rounded bg-muted">
                          {combineMode}
                        </span>
                        <div className="flex-1 h-px bg-border" />
                      </div>
                    )}

                    <div className="flex items-start gap-2 p-3 rounded-lg border bg-muted/30">
                      {/* Data type */}
                      <FormField
                        control={form.control}
                        name={`conditions.${index}.dataType`}
                        render={({ field }) => (
                          <FormItem className="w-[100px] shrink-0">
                            <Select
                              value={field.value}
                              onValueChange={(val) => {
                                field.onChange(val);
                                const defaultOp =
                                  OPERATORS[val as DataType][0].value;
                                form.setValue(
                                  `conditions.${index}.operator`,
                                  defaultOp,
                                );
                                form.setValue(
                                  `conditions.${index}.rightValue`,
                                  "",
                                );
                              }}
                            >
                              <FormControl>
                                <SelectTrigger className="h-10">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="string">String</SelectItem>
                                <SelectItem value="number">Number</SelectItem>
                                <SelectItem value="boolean">Boolean</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      {/* Left value */}
                      <FormField
                        control={form.control}
                        name={`conditions.${index}.leftValue`}
                        render={({ field }) => (
                          <FormItem className="flex-1 min-w-0">
                            <FormControl>
                              <Input
                                className="h-10 font-mono"
                                placeholder="{{variable}}"
                                {...field}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {/* Operator */}
                      <FormField
                        control={form.control}
                        name={`conditions.${index}.operator`}
                        render={({ field }) => (
                          <FormItem className="w-[140px] shrink-0">
                            <Select
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <FormControl>
                                <SelectTrigger className="h-10">
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {operators.map((op) => (
                                  <SelectItem key={op.value} value={op.value}>
                                    {op.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />

                      {/* Right value */}
                      {hasRightValue ? (
                        <FormField
                          control={form.control}
                          name={`conditions.${index}.rightValue`}
                          render={({ field }) => (
                            <FormItem className="flex-1 min-w-0">
                              <FormControl>
                                {dataType === "boolean" ? (
                                  <Select
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  >
                                    <SelectTrigger className="h-10">
                                      <SelectValue placeholder="value" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="true">true</SelectItem>
                                      <SelectItem value="false">
                                        false
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>
                                ) : (
                                  <Input
                                    className="h-10 font-mono"
                                    placeholder={
                                      dataType === "number" ? "42" : "value"
                                    }
                                    {...field}
                                  />
                                )}
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      ) : (
                        <div className="flex-1" />
                      )}

                      {/* Delete */}
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-10 w-10 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => remove(index)}
                        disabled={fields.length === 1}
                      >
                        <Trash2Icon className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => append(makeCondition())}
              >
                <PlusIcon className="size-4 mr-2" />
                Add condition
              </Button>
            </div>

            {/* Branch legend */}
            <div className="rounded-lg bg-muted p-3 space-y-1 text-xs text-muted-foreground">
              <p>
                <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-1.5" />
                <strong>True (T)</strong> — right handle — executes when
                conditions pass
              </p>
              <p>
                <span className="inline-block w-2 h-2 rounded-full bg-red-400 mr-1.5" />
                <strong>False (F)</strong> — bottom handle — executes when
                conditions fail
              </p>
            </div>

            <DialogFooter>
              <Button type="submit">Save</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
