import type { Metadata } from "next";
import { Policy } from "@/components/policy";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How OrbitCID handles identity, control-plane state, and self-hosted IPFS data.",
};

export default function PrivacyPage() {
  return (
    <Policy
      privacy
      lead="Your browser connects directly to your IPFS node. The hosted console handles sign-in, preferences and access to that node."
      sections={[
        [
          "account",
          "Browsing & sign-in",
          "You can browse the public pages without an account. Hosting and network providers may process request details such as your IP address, browser and requested pages. OrbitCID does not use advertising trackers or sell personal information.",
          "When you sign in, Google supplies your account identifier, name, email, verification status and profile picture. The authentication service uses provider credentials, session records and cookies to keep you signed in. Session records can include IP address and browser information.",
        ],
        [
          "workspace",
          "Workspace records",
          "The hosted database keeps your profile, preferences, node names and addresses, public keys, pairing records and activity. Activity may include timestamps, connection identifiers, CIDs, requested permissions and backup bucket names or prefixes. Account checks and database row policies restrict access.",
          "While the console is visible, your browser may check the selected node for status, storage, project counts, key expiry and backup status. You can choose manual checks in Settings.",
        ],
        [
          "files",
          "Public & private files",
          "Uploads travel directly to the paired agent. File bytes are not stored in the hosted workspace database. The node maintains its own catalog of names, sizes, project identifiers, visibility and CIDs.",
          "Public is the default. Other IPFS peers can retrieve and retain public data. Unpinning or revoking a key cannot recall copies. For private uploads, your node receives the original file and encrypts it before adding it to Kubo. Encrypted bytes and CIDs can still circulate. This does not hide data from the node operator or authorized project readers.",
        ],
        [
          "credentials",
          "Keys & sessions",
          "The console requests short-lived, scoped grants for a paired node. Your browser sees a newly created project key once; the agent stores a hash. A project key with read access can retrieve that project’s private files.",
          "Sign out to end your browser session. Disconnecting a node blocks new dashboard grants. Existing grants can last up to five minutes, and independently issued project keys remain valid until revoked or expired.",
        ],
        [
          "backups",
          "Optional backups",
          "R2 backups are off by default. If you enable them, your browser sends bucket credentials directly to the node. The agent encrypts its saved configuration and the snapshots it sends to your bucket. Your storage provider processes storage requests under its own policies.",
          "Snapshot contents can include pinned data, a file catalog and node metadata. Keep your bucket private. Making the bucket public can expose encrypted objects and any other objects stored there.",
        ],
        [
          "retention",
          "Retention & controls",
          "The console does not automatically erase your profile, activity or connection history when you log out or disconnect. Session expiry is not account deletion. Contact the operator of your deployment for account or privacy requests. Never post keys or personal information in public issues.",
          "You control the node and its volumes. Removing the backup connection leaves existing snapshots in your bucket. Retention cleanup depends on successful backup jobs and storage permissions. Review your bucket separately.",
        ],
        [
          "changes",
          "Service providers & changes",
          "The service relies on authentication, hosting and database providers. Self-hosted deployments may have different operators and policies. We will update the date on this page when this notice changes.",
        ],
      ]}
    />
  );
}
