import { fileUrl } from '../../utils/api';
import styles from './PostCard.module.css';

export default function PostMedia({ post }) {
    const url = fileUrl(post.file);
    if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(post.file)) return <video className={styles.media} src={url} controls preload="metadata" />;
    if (/\.(jpe?g|png|gif|webp|avif|bmp|svg)$/i.test(post.file)) {
        return <img className={styles.media} src={url} alt={`Attached to “${post.title}”`} loading="lazy" />;
    }
    return <a className={styles.attachment} href={url} target="_blank" rel="noreferrer">Open attachment</a>;
}
