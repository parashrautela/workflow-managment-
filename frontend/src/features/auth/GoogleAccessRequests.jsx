import { useEffect, useState } from 'react';
import { request } from '@/lib/api';
import { DropdownMenu } from 'radix-ui';
import { Check, MoreHorizontal } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field-error';
import { NativeSelect } from '@/components/ui/native-select';
import { RefreshButton } from '@/components/ui/refresh-button';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toaster';
import { employeeRoles } from '@/features/people/lib/roles';
import { askedLabel, groupRequests, matchingProfile } from './lib/accessRequests';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export function GoogleAccessRequests({ employees, projects, onChanged }) {
  // null until the first load: an unknown list must never read as "no requests".
  const [loaded, setLoaded] = useState(null),
    [loadError, setLoadError] = useState(''),
    [openId, setOpenId] = useState(''),
    [currentId, setCurrentId] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(null);
  const load = async () => {
    try {
      const data = await request('/api/founder/google/accounts');
      setLoaded(data.accounts);
      setCurrentId(data.currentAccountId);
      setLoadError('');
    } catch (problem) {
      setLoadError(problem.message);
    }
  };
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  const changed = async () => {
    await load();
    await onChanged?.();
  };
  const invite = async (event) => {
    event.preventDefault();
    const form = event.currentTarget,
      data = Object.fromEntries(new FormData(form));
    setConfirm({ action: 'invite', name: data.name, email: data.email, form });
  };
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await request(
        confirm.action === 'invite'
          ? '/api/founder/google/founders'
          : `/api/founder/google/accounts/${confirm.account.id}/founder`,
        {
          method: 'POST',
          body:
            confirm.action === 'invite'
              ? { name: confirm.name, email: confirm.email }
              : { action: confirm.action },
        },
      );
      confirm.form?.reset();
      setConfirm(null);
      if (result.signedOut) {
        location.assign('/');
        return;
      }
      await changed();
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  };
  const accounts = loaded || [];
  const founders = accounts.filter(
    (account) => account.kind === 'founder' && account.status === 'Approved',
  );
  const { waiting, declined } = groupRequests(accounts);
  const renderRequest = (account) => (
    <AccessRequest
      key={account.id}
      account={account}
      employees={employees}
      projects={projects}
      open={openId === account.id}
      onToggle={() => setOpenId(openId === account.id ? '' : account.id)}
      onChanged={changed}
      onFounder={() => setConfirm({ account, action: 'grant' })}
    />
  );
  return (
    <section className="space-y-4 card-box bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2>Waiting for access{loaded ? ` · ${waiting.length}` : ''}</h2>
          <p className="text-xs text-muted-foreground">
            People who signed in with Google and need your approval.
          </p>
        </div>
        <RefreshButton onRefresh={load} />
      </div>
      {loadError && (
        <div role="alert" className="card-box border-destructive/30 text-sm">
          <p className="font-medium text-destructive">
            {loaded ? 'Could not refresh this list' : 'Could not load access requests'}
          </p>
          <p className="text-muted-foreground">
            {loaded
              ? 'You are seeing an earlier version. Someone new may be waiting.'
              : 'Someone may be waiting. Use Refresh to try again.'}
          </p>
        </div>
      )}
      {!loaded && !loadError && (
        <div role="status" aria-label="Loading access requests" className="space-y-2">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      )}
      {loaded &&
        (waiting.length ? (
          <ul className="list-none divide-y border-y p-0">{waiting.map(renderRequest)}</ul>
        ) : (
          !loadError && (
            <p className="text-sm text-muted-foreground">
              No one is waiting. New people show up here after they sign in with Google.
            </p>
          )
        ))}
      {declined.length > 0 && (
        <details>
          <summary>Declined · {declined.length}</summary>
          <ul className="m-0 mt-2 list-none divide-y p-0">{declined.map(renderRequest)}</ul>
        </details>
      )}
      {loaded && (
        <details>
          <summary>Founders · {founders.length}</summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs text-muted-foreground">
              Every founder can manage people, appoint founders and change founder roles. At least one
              founder who has signed in must remain.
            </p>
            {founders.map((account) => (
              <div
                key={account.id}
                className="flex flex-wrap items-center justify-between gap-2 card-box"
              >
                <div>
                  <p className="text-sm font-medium">
                    {account.name}
                    {account.id === currentId ? ' · You' : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {account.email} ·{' '}
                    {account.claimed ? 'Connected' : 'Pre-approved; awaiting first sign-in'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={account.claimed && founders.filter((row) => row.claimed).length === 1}
                  title={
                    account.claimed && founders.filter((row) => row.claimed).length === 1
                      ? 'Add another founder who has signed in first'
                      : undefined
                  }
                  onClick={() => setConfirm({ account, action: 'revoke' })}
                >
                  {account.claimed ? 'Remove founder role' : 'Cancel founder invitation'}
                </Button>
              </div>
            ))}
            <form onSubmit={invite} className="space-y-3 border-t pt-3">
              <p className="text-sm font-medium">Add another founder</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs">
                  Full name
                  <Input name="name" required maxLength={120} />
                </label>
                <label className="grid gap-1 text-xs">
                  Google sign-in email
                  <Input
                    name="email"
                    type="email"
                    required
                    maxLength={200}
                    placeholder="name@gmail.com"
                  />
                </label>
              </div>
              <Button type="submit" variant="outline">
                Pre-approve founder
              </Button>
            </form>
            {accounts.some(
              (account) =>
                account.claimed && account.id !== currentId && account.status === 'Approved',
            ) && (
              <div className="space-y-2 border-t pt-3">
                <p className="text-sm font-medium">Transfer my founder role</p>
                <p className="text-xs text-muted-foreground">
                  Choose someone who has already signed in. They become a founder; you become an
                  employee and are signed out.
                </p>
                {accounts
                  .filter(
                    (account) =>
                      account.claimed && account.id !== currentId && account.status === 'Approved',
                  )
                  .map((account) => (
                    <Button
                      className="mr-2"
                      key={account.id}
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirm({ account, action: 'transfer' })}
                    >
                      Transfer to {account.name}
                    </Button>
                  ))}
              </div>
            )}
          </div>
        </details>
      )}
      {accounts.some(
        (account) =>
          account.kind === 'employee' && account.status === 'Approved' && account.claimed,
      ) && (
        <details>
          <summary>Manage connected employee roles</summary>
          <div className="mt-3 space-y-2">
            {accounts
              .filter(
                (account) =>
                  account.kind === 'employee' && account.status === 'Approved' && account.claimed,
              )
              .map((account) => (
                <div className="flex flex-wrap items-center justify-between gap-2" key={account.id}>
                  <p className="text-sm">
                    {account.name} · {account.email}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setConfirm({ account, action: 'grant' })}
                  >
                    Make founder
                  </Button>
                </div>
              ))}
          </div>
        </details>
      )}
      <Dialog
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!busy && !open) {
            setConfirm(null);
            setError('');
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {confirm?.action === 'invite' || confirm?.action === 'grant'
                ? 'Grant full founder access?'
                : confirm?.action === 'transfer'
                  ? 'Transfer your founder role?'
                  : 'Remove founder access?'}
            </DialogTitle>
            <DialogDescription>
              {confirm?.email || confirm?.account?.email}
              {' — '}
              {confirm?.action === 'invite' || confirm?.action === 'grant'
                ? 'This person will have full workspace access, including managing founders and employees.'
                : confirm?.action === 'transfer'
                  ? 'They will have full founder control. You will become an employee with your existing project assignments and be signed out.'
                  : 'Founder sessions will end immediately. A connected person keeps employee access to their assigned projects only.'}
            </DialogDescription>
          </DialogHeader>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setConfirm(null);
                setError('');
              }}
            >
              Cancel
            </Button>
            <Button disabled={busy} onClick={run}>
              {busy ? 'Saving…' : 'Confirm role change'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

const initials = (name) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

function AccessRequest({ account, employees, projects, open, onToggle, onChanged, onFounder }) {
  const waiting = account.status === 'Pending';
  return (
    <li className="py-3">
      <div className="flex items-center gap-3">
        <Avatar aria-hidden="true">
          <AvatarFallback>{initials(account.name)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{account.name}</p>
          <p className="text-xs break-words text-muted-foreground">
            {[account.email, waiting && askedLabel(account.requestedAt)]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          aria-expanded={open}
          aria-label={`${open ? 'Close' : 'Review'} ${account.name}`}
          onClick={onToggle}
        >
          {open ? 'Close' : 'Review'}
        </Button>
      </div>
      {open && (
        <ReviewForm
          account={account}
          employees={employees}
          projects={projects}
          onChanged={onChanged}
          onDone={onToggle}
          onFounder={waiting ? onFounder : null}
        />
      )}
    </li>
  );
}

function ReviewForm({ account, employees, projects, onChanged, onDone, onFounder }) {
  const [chosenId, setChosenId] = useState(''),
    [chosenRole, setChosenRole] = useState(''),
    [projectIds, setProjectIds] = useState([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  // Worked out on every render, because the employee list can arrive after this form opens.
  const match = matchingProfile(account, employees);
  const profile = match || employees.find((employee) => employee.id === chosenId);
  const role = chosenRole || profile?.designation || '';
  const roles = [...new Set([profile?.designation, ...employeeRoles].filter(Boolean))];
  const linkable = employees.filter(
    (employee) => employee.active !== false && !employee.googleLinked,
  );
  const activeProjects = projects.filter(
    (project) => !['Completed', 'Abandoned'].includes(project.status),
  );
  const already = activeProjects.filter((project) => profile?.projectIds?.includes(project.id));
  const choices = activeProjects.filter((project) => !already.includes(project));
  const added = choices.filter((project) => projectIds.includes(project.id));
  const total = already.length + added.length;

  const decide = async (status) => {
    if (status === 'Approved' && !role) {
      setError('Choose a role first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await request(`/api/founder/google/accounts/${account.id}/decision`, {
        method: 'POST',
        body: {
          status,
          employeeId: profile?.id || '',
          projectIds: added.map((project) => project.id),
          role,
          designation: role,
        },
      });
      toast(
        status === 'Approved'
          ? `${account.name} can now sign in.`
          : `${account.name} was declined. You can still approve them under Declined.`,
      );
      onDone();
    } catch (problem) {
      setError(problem.message);
    }
    // Also after a failure: the list or the employee profiles may have changed underneath.
    await onChanged();
    setBusy(false);
  };

  return (
    <div className="mt-3 space-y-4 sm:pl-11">
      {match ? (
        <p className="text-sm">
          Matches <strong className="font-medium">{match.name}</strong>
          {match.designation ? `, ${match.designation}` : ''}, already on your team.
        </p>
      ) : (
        linkable.length > 0 && (
          <label className="grid max-w-sm gap-1 text-xs">
            Who is this?
            <NativeSelect value={chosenId} onChange={(event) => setChosenId(event.target.value)}>
              <option value="">Someone new to the team</option>
              {linkable.map((employee) => (
                <option value={employee.id} key={employee.id}>
                  {[employee.name, employee.designation].filter(Boolean).join(' · ')}
                </option>
              ))}
            </NativeSelect>
          </label>
        )
      )}
      <label className="grid max-w-sm gap-1 text-xs">
        Role
        <NativeSelect
          value={role}
          aria-invalid={Boolean(error) && !role}
          onChange={(event) => {
            setChosenRole(event.target.value);
            setError('');
          }}
        >
          <option value="" disabled>
            Choose a role…
          </option>
          {roles.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </NativeSelect>
      </label>
      <fieldset className="space-y-2">
        <legend className="text-xs">Projects they can see</legend>
        {already.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Already on {already.map((project) => project.name).join(', ')}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {choices.map((project) => {
            const selected = projectIds.includes(project.id);
            return (
              <Button
                key={project.id}
                variant="outline"
                size="sm"
                aria-pressed={selected}
                className={`max-w-full ${selected ? 'border-foreground' : ''}`}
                onClick={() =>
                  setProjectIds(
                    selected
                      ? projectIds.filter((id) => id !== project.id)
                      : [...projectIds, project.id],
                  )
                }
              >
                {selected && <Check aria-hidden="true" />}
                <span className="truncate">{project.name}</span>
              </Button>
            );
          })}
        </div>
        {!total && (
          <p className="text-xs text-muted-foreground">
            With no project chosen, they can sign in but won’t see any work.
          </p>
        )}
      </fieldset>
      <FieldError>{error}</FieldError>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={busy} onClick={() => decide('Approved')}>
          {total
            ? `Give access to ${total} project${total === 1 ? '' : 's'}`
            : 'Approve without projects'}
        </Button>
        {account.status !== 'Rejected' && (
          <Button disabled={busy} variant="outline" onClick={() => decide('Rejected')}>
            Decline
          </Button>
        )}
        {onFounder && (
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button
                disabled={busy}
                variant="ghost"
                size="icon"
                aria-label={`More options for ${account.name}`}
              >
                <MoreHorizontal />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={4}
                className="z-50 min-w-48 rounded-lg border bg-card p-1 shadow-md"
              >
                <DropdownMenu.Item
                  className="flex h-9 cursor-pointer items-center rounded-md px-2 text-sm outline-none data-[highlighted]:bg-muted max-sm:h-11"
                  onSelect={onFounder}
                >
                  Make founder…
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        )}
      </div>
    </div>
  );
}
