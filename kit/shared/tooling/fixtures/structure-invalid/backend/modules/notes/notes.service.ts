import { secret as authSecret } from '../auth/auth.service';
import { secret } from '../secret/index';
export const bad = () => authSecret() + secret();
