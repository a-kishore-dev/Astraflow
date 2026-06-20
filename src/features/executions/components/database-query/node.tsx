"use client";

import { type Node, type NodeProps, useReactFlow } from "@xyflow/react";
import { DatabaseIcon } from "lucide-react";
import { memo, useState } from "react";
import { DATABASE_QUERY_CHANNEL_NAME } from "@/inngest/channels/database-query";
import { useNodeStatus } from "../../hooks/use-node-status";
import { BaseExecutionNode } from "../base-execution-node";
import { fetchDatabaseQueryRealtimeToken } from "./action";
import { DatabaseQueryDialog, type DatabaseQueryFormValues } from "./dialog";

type DatabaseQueryNodeData = {
  query?: string;
  connectionString?: string;
  variableName?: string;
};

type DatabaseQueryNodeType = Node<DatabaseQueryNodeData>;

export const DatabaseQueryNode = memo(
  (props: NodeProps<DatabaseQueryNodeType>) => {
    const [dialogOpen, setDialogOpen] = useState(false);

    const { setNodes } = useReactFlow();

    const nodeStatus = useNodeStatus({
      nodeId: props.id,
      channel: DATABASE_QUERY_CHANNEL_NAME,
      topic: "status",
      refreshToken: fetchDatabaseQueryRealtimeToken,
    });

    const handleOpenSettings = () => {
      setDialogOpen(true);
    };

    const handleSubmit = (values: DatabaseQueryFormValues) => {
      setNodes((nodes) => {
        return nodes.map((node) => {
          if (node.id === props.id) {
            return {
              ...node,
              data: {
                ...node.data,
                ...values,
              },
            };
          }
          return node;
        });
      });
    };

    const nodeData = props.data;
    const description = nodeData?.query
      ? `Query: ${nodeData.query.slice(0, 30)}...`
      : "Not configured";

    return (
      <>
        <DatabaseQueryDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSubmit={handleSubmit}
          defaultValues={nodeData}
        />
        <BaseExecutionNode
          {...props}
          id={props.id}
          name="Database Query"
          status={nodeStatus}
          description={description}
          icon={DatabaseIcon}
          onSettings={handleOpenSettings}
          onDoubleClick={handleOpenSettings}
        />
      </>
    );
  },
);

DatabaseQueryNode.displayName = "DatabaseQueryNode";
