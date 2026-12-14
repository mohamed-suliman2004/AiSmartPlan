import { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg {...props} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Open Book */}
            <path
                d="M6 12.5C6 11.1193 7.11929 10 8.5 10H15.5C17.9853 10 20 12.0147 20 14.5V31.5C20 30.1193 18.8807 29 17.5 29H8.5C7.11929 29 6 27.8807 6 26.5V12.5Z"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                d="M34 12.5C34 11.1193 32.8807 10 31.5 10H24.5C22.0147 10 20 12.0147 20 14.5V31.5C20 30.1193 21.1193 29 22.5 29H31.5C32.8807 29 34 27.8807 34 26.5V12.5Z"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            {/* AI Sparkle */}
            <path
                d="M20 3L21.75 7.25L26 9L21.75 10.75L20 15L18.25 10.75L14 9L18.25 7.25L20 3Z"
                fill="currentColor"
            />
        </svg>
    );
}
