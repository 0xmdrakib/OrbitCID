import type { Metadata } from "next";
import { ConsoleApp } from "@/components/console-app";
import "../nodes.css";

export const metadata: Metadata = { title: "Console", robots: { index: false, follow: false } };
export default function ConsolePage() { return <ConsoleApp/>; }
