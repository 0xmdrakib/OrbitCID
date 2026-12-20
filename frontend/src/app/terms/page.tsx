import type { Metadata } from "next";
import { Policy } from "@/components/policy";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "Terms for using the OrbitCID open-source IPFS control plane.",
};

export default function TermsPage() {
  return (
    <Policy
      lead="OrbitCID is a control panel for infrastructure you operate. By using this hosted console, you agree to the terms below."
      sections={[
        [
          "service",
          "What OrbitCID provides",
          "You can use the console to pair a Kubo node, manage files, issue project keys and configure optional backups. The hosted console does not provide an IPFS node, storage allocation or continuous availability for your content.",
        ],
        [
          "infrastructure",
          "Hosting & costs",
          "Only pair infrastructure you own or are authorized to manage. Secure the agent with HTTPS, keep Kubo administration private and maintain updates. You are responsible for your server, domain, connectivity, bandwidth, storage and third-party charges, including backup traffic.",
        ],
        [
          "publication",
          "Content & publication",
          "Only upload, pin or share content you have the right to use. Public uploads are readable by CID. A public gateway link is not an access credential. Removing your pin cannot remove data another peer has retained.",
          "Select Private before uploading sensitive files. The agent encrypts private uploads before adding them to IPFS. It cannot retroactively make earlier public copies private. Protect the host and keep recovery material separately.",
        ],
        [
          "access",
          "Account & project access",
          "Protect your Google account and issue only the permissions each integration needs. Keep keys out of public repositories and client applications. Keys in the same project share that project’s files, including private files.",
          "Revoke unnecessary keys, pause scheduled jobs and review exposed endpoints before disconnecting a node. Disconnecting stops new console grants, not independent API keys, public gateways or backup jobs.",
        ],
        [
          "abuse",
          "Acceptable use",
          "Do not use OrbitCID for illegal content, infringement, harassment, malware distribution, credential theft or unauthorized access. Do not bypass usage limits, overload the service, use it as an unrestricted relay or interfere with other users’ systems.",
        ],
        [
          "recovery",
          "Backups & availability",
          "A paired node must be reachable for management. The hosted service and software do not guarantee uptime, persistence or recovery. Maintain independent backups and test restoration.",
          "Optional R2 snapshots are periodic, not live mirrors. Check the last successful run. Keep the original pairing material secure; losing it can prevent recovery. Disconnecting R2 does not delete existing snapshots.",
        ],
        [
          "license",
          "License & updates",
          "The source code is available under the MIT License. These terms apply to this hosted service and do not change the permissions or warranty disclaimer of the software license.",
          "Updates will appear here with a revised date. Continued use after the effective date indicates acceptance of the updated terms.",
        ],
      ]}
    />
  );
}
