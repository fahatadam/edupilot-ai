'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Check,
  CheckCheck,
  Trash2,
  BookOpen,
  Compass,
  FolderKanban,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { Button, Select, Tabs, TabsContent, TabsList, TabsTrigger } from '@edupilot/ui';
import { useDashboard } from '@/components/dashboard/dashboard-provider';
import { Chip, DemoLabel, Empty, PageHeader, Panel } from '@/components/dashboard/primitives';
import { displayDate } from '@/lib/dashboard/state';

const symbols = {
  Learning: BookOpen,
  Mentor: Compass,
  Portfolio: FolderKanban,
  Platform: Sparkles,
};
export function NotificationCentre() {
  const { state, readNotification, deleteNotification, toast } = useDashboard();
  const [tab, setTab] = useState('all'),
    [category, setCategory] = useState('All categories');
  const unread = state.notifications.filter((item) => !item.read).length;
  const filtered = state.notifications.filter(
    (item) =>
      (tab === 'all' || !item.read) &&
      (category === 'All categories' || item.category === category),
  );
  return (
    <div className="d-notification-page">
      <PageHeader
        eyebrow="A FEW THINGS TO KEEP YOU MOVING"
        title="Notification Centre"
        description="Sample updates about your learning, roadmap and portfolio. You choose what to explore next."
      >
        <Button
          variant="secondary"
          disabled={!unread}
          onClick={() => {
            readNotification();
            toast('All sample notifications marked as read.');
          }}
        >
          <CheckCheck size={15} />
          Mark all as read
        </Button>
      </PageHeader>
      <Panel>
        <Tabs value={tab} onValueChange={setTab}>
          <div className="d-notification-filters">
            <TabsList className="tabs-list d-tabs">
              <TabsTrigger value="all">
                All notifications ({state.notifications.length})
              </TabsTrigger>
              <TabsTrigger value="unread">Unread ({unread})</TabsTrigger>
            </TabsList>
            <Select
              aria-label="Notification category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option>All categories</option>
              <option>Learning</option>
              <option>Mentor</option>
              <option>Portfolio</option>
              <option>Platform</option>
            </Select>
          </div>
          {['all', 'unread'].map((value) => (
            <TabsContent key={value} value={value}>
              {filtered.length ? (
                <div className="d-notification-list">
                  {filtered.map((item) => {
                    const Icon = symbols[item.category];
                    return (
                      <article className={!item.read ? 'd-notification-unread' : ''} key={item.id}>
                        <span className="d-icon-tile">
                          <Icon size={19} />
                        </span>
                        <div>
                          <div className="d-notification-item-head">
                            <Chip tone="neutral">{item.category} · Sample</Chip>
                            {!item.read && <span className="d-unread-dot" />}
                          </div>
                          <Link href={item.href} onClick={() => readNotification(item.id)}>
                            <h2>{item.title}</h2>
                            <ArrowUpRight size={13} />
                          </Link>
                          <p>{item.message}</p>
                          <time dateTime={item.createdAt}>
                            {displayDate(item.createdAt, state.preferences)}
                          </time>
                        </div>
                        <div className="d-notification-item-actions">
                          {!item.read ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Mark ${item.title} as read`}
                              onClick={() => readNotification(item.id)}
                            >
                              <Check size={16} />
                            </Button>
                          ) : (
                            <Chip tone="neutral">Read</Chip>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete notification: ${item.title}`}
                            onClick={() => deleteNotification(item.id)}
                          >
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <Empty
                  title={tab === 'unread' ? 'You’re all caught up' : 'A little quiet can be nice'}
                  description={
                    category !== 'All categories'
                      ? 'No sample notifications match this category.'
                      : 'No sample notifications left in this view.'
                  }
                >
                  {category !== 'All categories' && (
                    <Button variant="secondary" onClick={() => setCategory('All categories')}>
                      Show all categories
                    </Button>
                  )}
                </Empty>
              )}
            </TabsContent>
          ))}
        </Tabs>
        <DemoLabel>Sample notifications only. No messages are delivered by a service.</DemoLabel>
      </Panel>
    </div>
  );
}
