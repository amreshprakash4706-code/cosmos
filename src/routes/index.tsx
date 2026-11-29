import { createFileRoute } from "@tanstack/react-router";
import { CosmosApp } from "../cosmos/ui/CosmosApp";

export const Route = createFileRoute("/")({ component: CosmosApp });
