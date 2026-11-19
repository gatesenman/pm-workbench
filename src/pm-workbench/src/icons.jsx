// 统一图标：lucide-react（SVG，随应用打包，离线可用），颜色继承 currentColor，适配深浅主题
import React from 'react';
import { Compass, BookOpen, Palette, Wrench, FlaskConical, BadgeCheck } from 'lucide-react';
export * from 'lucide-react';
const MAP = { plan: Compass, story: BookOpen, design: Palette, dev: Wrench, test: FlaskConical, accept: BadgeCheck };
export const AgentIcon = ({ id, size = 16, ...rest }) => { const C = MAP[id] || Compass; return <C size={size} strokeWidth={2} {...rest} />; };
export const Ico = ({ as: C, size = 15, ...rest }) => <C size={size} strokeWidth={2} className="ico" aria-hidden="true" {...rest} />;
