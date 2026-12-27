import type { Meta, StoryObj } from "@storybook/react-vite";
import { Badge } from "../Badge/index.ts";
import { IconButton } from "../Button/index.ts";
import { Icon } from "../Icon/index.ts";
import { More, TrustAsk, TrustEdit } from "../Icon/icons.ts";
import { Skeleton } from "../Skeleton/index.ts";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "./Table.tsx";
import styles from "./Table.stories.module.css";

const meta = {
  title: "Layout/Table",
  component: Table,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className={styles.frame}>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Rows of the same kind of thing compared across a few columns: usage by person, people and trust, keys, runners. A 32px header in `muted-foreground` over a `border` line, then 36px rows divided by a fainter line. Numbers are right-aligned in the code face, and a row's actions are in a trailing icon button. At most five columns. A real table, never for layout.",
      },
    },
  },
} satisfies Meta<typeof Table>;

export default meta;
type Story = StoryObj<typeof meta>;

function UsageHeader() {
  return (
    <TableHeader>
      <TableRow>
        <TableHead>Person</TableHead>
        <TableHead>Prompts</TableHead>
        <TableHead align="number">Tokens</TableHead>
      </TableRow>
    </TableHeader>
  );
}

/** Point at a row and it takes a faint fill. */
export const UsageByPerson: Story = {
  render: () => (
    <Table>
      <TableCaption>Usage by person in this session</TableCaption>
      <UsageHeader />
      <TableBody>
        <TableRow>
          <TableCell>Sam Okafor</TableCell>
          <TableCell>6</TableCell>
          <TableCell align="number">121k</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Maya Lindqvist</TableCell>
          <TableCell>3</TableCell>
          <TableCell align="number">48k</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Noor Haddad</TableCell>
          <TableCell>1</TableCell>
          <TableCell align="number">15k</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/** The chosen row is on half-strength `muted`. */
export const Selected: Story = {
  render: () => (
    <Table>
      <TableCaption>Usage by person in this session</TableCaption>
      <UsageHeader />
      <TableBody>
        <TableRow>
          <TableCell>Sam Okafor</TableCell>
          <TableCell>6</TableCell>
          <TableCell align="number">121k</TableCell>
        </TableRow>
        <TableRow aria-selected="true">
          <TableCell>Maya Lindqvist</TableCell>
          <TableCell>3</TableCell>
          <TableCell align="number">48k</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/** A row's actions are in a trailing icon button, named for the row. */
export const WithRowActions: Story = {
  render: () => (
    <Table>
      <TableCaption>People and their access</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Person</TableHead>
          <TableHead>Trust</TableHead>
          <TableHead>Joined</TableHead>
          <TableHead>
            <span className={styles.hidden}>Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Maya Lindqvist</TableCell>
          <TableCell>
            <Badge variant="edit">
              <Icon icon={TrustEdit} />
              Edit
            </Badge>
          </TableCell>
          <TableCell>10:11</TableCell>
          <TableCell align="end">
            <IconButton size="sm" icon={More} label="Actions for Maya" />
          </TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Jonas Weber</TableCell>
          <TableCell>
            <Badge variant="ask">
              <Icon icon={TrustAsk} />
              Ask
            </Badge>
          </TableCell>
          <TableCell>10:40</TableCell>
          <TableCell align="end">
            <IconButton size="sm" icon={More} label="Actions for Jonas" />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/** Nothing yet: one row says what will appear here. */
export const Empty: Story = {
  render: () => (
    <Table>
      <TableCaption>Usage by person in this session</TableCaption>
      <UsageHeader />
      <TableBody>
        <TableEmpty columns={3}>Usage appears here after the first prompt.</TableEmpty>
      </TableBody>
    </Table>
  ),
};

/** Loading: three rows of skeletons. */
export const Loading: Story = {
  render: () => (
    <Table aria-busy="true">
      <TableCaption>Usage by person in this session</TableCaption>
      <UsageHeader />
      <TableBody>
        {["70%", "55%", "62%"].map((width) => (
          <TableRow key={width}>
            <TableCell>
              <Skeleton className={styles.bar} style={{ width }} />
            </TableCell>
            <TableCell>
              <Skeleton className={styles.bar} style={{ width: "40%" }} />
            </TableCell>
            <TableCell>
              <Skeleton className={styles.bar} style={{ width: "60%", marginLeft: "auto" }} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  ),
};
